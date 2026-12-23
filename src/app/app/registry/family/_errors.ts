import type { Translate } from "@/i18n";
import { catalogError } from "../../products/_components/shared";
import { visionError } from "../../products/_components/ai-section";

const OWN = [
  "family_not_found",
  "family_name_required",
  "family_name_taken",
  "category_not_found",
  "family_supplier_unknown",
] as const;

/** O texto do `?error=` da lista e da página da Família. */
export function familyRegistryError(
  t: Translate,
  error: string | null,
): string | null {
  if (!error) return null;
  const own = OWN.find((code) => code === error);
  return own
    ? t(`familyRules.error.${own}`)
    : (visionError(t, error) ?? catalogError(t, error) ?? t("common.error"));
}
