import type { Translate } from "@/i18n";
import type { FamilySupplier } from "@/lib/services/product-families";
import { CheckPicker, type CheckOption } from "@/components/check-picker";

/** Os Suppliers como opções da escolha (código, cidade, país e o inativo, embaixo). */
export const supplierOptions = (
  t: Translate,
  suppliers: readonly FamilySupplier[],
): CheckOption[] =>
  suppliers.map((s) => ({
    value: s.id,
    name: s.name,
    detail: [
      s.code ? t("partyPicker.code", { code: s.code }) : null,
      s.city,
      s.country,
      s.active ? null : t("familyRules.suppliers.inactive"),
    ]
      .filter(Boolean)
      .join(" · "),
  }));

/** Os Suppliers da Família: na caixa da lista e na aba da página dela. */
export function FamilySuppliersPicker({
  t,
  options,
  selected,
}: {
  t: Translate;
  options: CheckOption[];
  selected: readonly FamilySupplier[];
}) {
  return (
    <>
      <p className="mb-3 text-sm text-zinc-600">
        {t("familyRules.suppliers.hint")}
      </p>
      <CheckPicker
        name="supplierId"
        marker={{ list: "family-suppliers", item: "family-supplier" }}
        options={options}
        selected={selected.map((s) => s.id)}
        properNames
        labels={{
          search: t("familyRules.suppliers.search"),
          selected: t("familyRules.suppliers.selected", { n: "{n}" }),
          none: t("familyRules.suppliers.none"),
          noMatch: t("familyRules.suppliers.noMatch"),
          remove: t("partyFamilies.remove", { name: "{name}" }),
        }}
      />
    </>
  );
}
