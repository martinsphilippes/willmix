import type {
  Division,
  LinePrompts,
  Family,
  ProductLine,
  RequirementTemplate,
} from "@/lib/db/schema";
import type { FamilyIndex } from "@/lib/families";
import { DEFAULT_PREPARATION_REQUIREMENTS } from "@/lib/workflow/templates";

/*
 * Regras pela Família (dono, 03/12/2026): o checklist da Preparação, as
 * certificações obrigatórias, os prompts de IA, a agência de arte e a divisão
 * (analista responsável) ficam na Família do portal (`families`; dono,
 * 23/12/2026) e valem para todo produto dela (produto → grupo
 * `product_lines` → Categoria do grupo → Família).
 * As colunas antigas da linha ficam no banco, mas não são mais lidas.
 */

export interface FamilyRules {
  requirements: RequirementTemplate[];
  requiredCertifications: string[] | null;
  prompts: LinePrompts | null;
  agencyId: string | null;
  division: Division | null;
}

/** As regras da família, com o padrão no que ela não define (sem família: só o padrão). */
export function rulesOfFamily(
  family: Partial<Family> | null | undefined,
): FamilyRules {
  return {
    requirements: family?.requirements?.length
      ? family.requirements
      : DEFAULT_PREPARATION_REQUIREMENTS,
    requiredCertifications: family?.requiredCertifications?.length
      ? family.requiredCertifications
      : null,
    prompts: family?.prompts ?? null,
    agencyId: family?.agencyId ?? null,
    division: family?.division ?? null,
  };
}

/**
 * O grupo (linha) com as regras da família no lugar das dele: quem lê
 * `requirements`, `requiredCertifications`, `prompts`, `agencyId` ou
 * `division` de um grupo lê a família.
 */
export function withFamilyRules<L extends ProductLine>(
  line: L,
  index: Pick<FamilyIndex, "byCode" | "familyOf">,
): L {
  const code = index.familyOf(line.familyCode);
  const family = code ? index.byCode.get(code) : undefined;
  return { ...line, ...rulesOfFamily(family) };
}
