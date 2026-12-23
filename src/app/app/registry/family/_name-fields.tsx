import type { Translate } from "@/i18n";
import type { Family } from "@/lib/db/schema";
import { Field, Input } from "@/components/ui";

/** Os três nomes da Família: na criação e na página dela. */
export function FamilyNameFields({
  t,
  family,
}: {
  t: Translate;
  family?: Pick<Family, "name" | "nameEn" | "nameZh">;
}) {
  return (
    <>
      <Field label={t("familyRules.name")}>
        <Input
          name="familyName"
          required
          maxLength={160}
          defaultValue={family?.name ?? ""}
        />
      </Field>
      <Field label={t("familyRules.nameEn")} hint={t("familyRules.nameEnHint")}>
        <Input
          name="familyNameEn"
          maxLength={160}
          defaultValue={family?.nameEn ?? ""}
        />
      </Field>
      <Field label={t("familyRules.nameZh")}>
        <Input
          name="familyNameZh"
          maxLength={160}
          defaultValue={family?.nameZh ?? ""}
        />
      </Field>
    </>
  );
}
