import type { Translate } from "@/i18n";
import { pickableFamilies } from "@/lib/families";
import { familyIndex } from "@/lib/services/families";
import { partyFamilyCodes } from "@/lib/services/product-families";
import { Card } from "./ui";
import { CheckPicker } from "./check-picker";

/** Erros desta seção (?error=) com texto próprio. */
const FAMILY_ERRORS = ["family_unknown", "family_party_type"] as const;

/*
 * Seção "Famílias de produto" do cadastro do parceiro (dono, 18/11/2026;
 * docs/PARTNER_FAMILIES.md), no lugar das "Linhas atendidas": Fornecedor,
 * Trading, Supplier e Factory, na ficha de Parceiros (/app/parties/<id>,
 * aba Famílias). São as Famílias do portal (/app/registry/family), cada uma
 * com as Categorias do grupo que agrega; o parceiro marcado entra na cotação
 * de compra dos produtos delas.
 *
 * Fica dentro do formulário da ficha em abas (dono, 06/12/2026): o Salvar
 * da barra fixa grava as famílias (`familiesForm`).
 */
export async function PartyFamiliesCard({
  partyId,
  t,
  error,
}: {
  partyId: string;
  t: Translate;
  error: string | null;
}) {
  const [index, mine] = await Promise.all([
    familyIndex(),
    partyFamilyCodes(partyId),
  ]);
  // Família sem categoria só aparece se o parceiro ainda a tem.
  const families = pickableFamilies(index, mine);
  const errorText =
    error && (FAMILY_ERRORS as readonly string[]).includes(error)
      ? t(`partyFamilies.error.${error}` as Parameters<Translate>[0])
      : null;
  const picker = (
    <CheckPicker
      name="familyCode"
      marker={{ list: "party-families", item: "party-family" }}
      options={families.map((f) => ({
        value: f.code,
        name: f.name,
        detail: index
          .categoriesOf(f.code)
          .filter((c) => c.active)
          .map((c) => c.name)
          .join(", "),
      }))}
      selected={mine}
      labels={{
        search: t("partyFamilies.search"),
        selected: t("partyFamilies.selected", { n: "{n}" }),
        none: t("partyFamilies.none"),
        noMatch: t("partyFamilies.noMatch"),
        remove: t("partyFamilies.remove", { name: "{name}" }),
      }}
    />
  );
  return (
    <section id="families" className="mt-4 scroll-mt-4">
      <Card title={t("partyFamilies.title")}>
        <div className="space-y-3" data-party-families={mine.length}>
          <p className="text-xs text-zinc-600">{t("partyFamilies.hint")}</p>
          {errorText ? (
            <p
              className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900"
              role="alert"
            >
              {errorText}
            </p>
          ) : null}
          <div className="space-y-3">
            <input type="hidden" name="familiesForm" value="1" />
            {picker}
          </div>
        </div>
      </Card>
    </section>
  );
}
