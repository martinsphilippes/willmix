import {
  INSPECTION_FIELD_RULES,
  type InspectionField,
} from "@/lib/inspection-sheet";
import type { InspectionSheetLine } from "@/lib/services/inspection-sheet";
import type { Translate } from "@/i18n";
import type { SheetValueProblem } from "@/lib/inspection-sheet";

/** O texto de cada erro de valor da validação na hora (dono, 21/12/2026). */
export function sheetValueMessages(
  t: Translate,
): Record<SheetValueProblem, string> {
  return {
    eanLength: t("inspectionV2.invalid.eanLength"),
    dunLength: t("inspectionV2.invalid.dunLength"),
    checkDigit: t("inspectionV2.invalid.checkDigit"),
    integer: t("inspectionV2.invalid.integer"),
    number: t("inspectionV2.invalid.number"),
    text: t("inspectionV2.invalid.text"),
  };
}

/*
 * Atributos do campo de um dado do mapa para o alerta dos 5% na hora
 * (`InspectionToleranceWatch`). Conferência cega (dono, 20/12/2026;
 * docs/INSPECTION_SHEET.md, seção 10.9): para quem não vê o portal, o valor
 * dele não vai para a tela; a tela pergunta ao servidor (`data-check`).
 */
export function toleranceProps(
  blind: boolean,
  orderId: string,
  line: InspectionSheetLine,
  field: InspectionField,
): Record<string, string | boolean | undefined> {
  const rule = INSPECTION_FIELD_RULES[field];
  // A validação do valor na hora vale para todo dado (dono, 21/12/2026).
  if (!rule.tolerance) return { "data-sheet-field": field };
  const cell = line.row.cells[field];
  return {
    "data-sheet-field": field,
    "data-tolerance": rule.tolerance,
    ...(blind
      ? { "data-check": `${orderId}|${line.item.id}|${field}` }
      : { "data-system": cell.system === null ? "" : String(cell.system) }),
    "data-out-of-range": cell.outOfRange || undefined,
  };
}

/** "Código - Nome" (dono, 20/12/2026): o código do item antes do nome. */
export function codeAndName(line: InspectionSheetLine, name: string) {
  const code = line.row.cells.itemCode.system;
  return code ? `${code} - ${name}` : name;
}
