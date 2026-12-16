import { describe, expect, it } from "vitest";
import {
  boxEan,
  boxEanPending,
  boxEanStpBody,
} from "@/lib/integrations/sankhya-box-ean";
import {
  boxEanFields,
  productRowFromView,
} from "@/lib/integrations/sankhya-views";

describe("EAN das caixas pelo Sankhya (técnico, 15/12/2026)", () => {
  it("a STP_CALCULA_EAN14: INICIO 1 na CX e 2 na IN e na C1, uma por volume", () => {
    const cx = boxEanStpBody("31001", "CX");
    expect(cx.stpCall).toMatchObject({
      actionID: 21,
      procName: "STP_CALCULA_EAN14",
      rootEntity: "VolumeAlternativo",
    });
    expect(cx.stpCall.params.param[0]).toEqual({
      type: "S",
      paramName: "INICIO",
      $: "1",
    });
    expect(cx.stpCall.rows.row[0].field).toEqual([
      { fieldName: "CODPROD", $: 31001 },
      { fieldName: "CODVOL", $: "CX" },
      { fieldName: "CONTROLE", $: " " },
    ]);
    expect(boxEanStpBody(1, "IN").stpCall.params.param[0].$).toBe("2");
    expect(boxEanStpBody(1, "C1").stpCall.params.param[0].$).toBe("2");
  });

  it("calcula só a caixa que existe e ainda está sem o EAN", () => {
    expect(
      boxEanPending(["CX", "IN"], { EAN_CX: "17891234567892", EAN_IN: null }),
    ).toEqual(["IN"]);
    expect(boxEanPending(["cx "], {})).toEqual(["CX"]);
    expect(boxEanPending([], {})).toEqual([]);
  });

  it("a consulta de produto vira o DUN-14 do portal; vazio não apaga", () => {
    expect(boxEan(" 1789-1234 5678 92")).toBe("17891234567892");
    expect(boxEan("123")).toBeNull();
    expect(
      boxEanFields({
        EAN_CX: "17891234567892",
        EAN_IN: "",
        EAN_C1: "27891234567899",
      }),
    ).toEqual({ dun14Master: "17891234567892", dun14Inner: "27891234567899" });
    expect(boxEanFields({ EAN_CX: null })).toEqual({});
    // A carga lê as colunas da view com o mesmo nome.
    expect(
      productRowFromView({ COD_PRODUTO: 1, EAN_CX: "17891234567892" }),
    ).toMatchObject({ CODPROD: 1, EAN_CX: "17891234567892" });
  });
});
