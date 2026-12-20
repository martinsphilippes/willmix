import {
  INSPECTION_FIELD_RULES,
  type InspectionField,
} from "@/lib/inspection-sheet";
import type { InspectionSheetLine } from "@/lib/services/inspection-sheet";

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
  if (!rule.tolerance) return {};
  const cell = line.row.cells[field];
  return {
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
