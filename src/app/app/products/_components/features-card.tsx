import type { Translate } from "@/i18n";
import type { Product, User } from "@/lib/db";
import {
  FEATURE_FIELDS,
  featureChanges,
  shownFeatureValues,
} from "@/lib/product-features";
import { registryLabels } from "@/lib/registry-labels";
import {
  readProductFeatures,
  typedFeaturesDraft,
} from "@/lib/services/product-features";
import { canCreateRegistry } from "@/lib/services/sankhya-registry";
import { Alert, FoldCard } from "@/components/ui";
import {
  CompactRegistrationFields,
  colorCreateLabels,
  registrationGroupLabels,
  type FormExtras,
} from "../../product-registration/_components/registration-form";

/*
 * Características na ficha do produto (dono, 18/12/2026;
 * docs/PRODUCT_REGISTRATION.md, "Características na ficha do produto"): o
 * bloco do Cadastrar produto na aba Cadastro, logo abaixo de Fornecedor e
 * negociação, dentro do formulário da ficha. Os valores vêm do Sankhya na
 * hora; a base (o que o quadro mostrou) volta no envio, e o "Salvar ficha"
 * manda ao Sankhya só o que mudou. Sem o Sankhya, só o aviso.
 */

const title = (t: Translate) => t("productRegistration.section.features");

export async function ProductFeaturesCard({
  user,
  product,
  failed = false,
  t,
}: {
  user: User;
  product: Pick<Product, "id" | "sankhyaCode" | "portalOnly">;
  /** A tela é a volta de um "Salvar ficha" que não salvou (?error=). */
  failed?: boolean;
  t: Translate;
}) {
  const view = await readProductFeatures(product);
  if (view.state !== "ready")
    return (
      <FoldCard title={title(t)} fold="features" defaultOpen>
        <p
          className="text-sm text-zinc-600"
          data-product-features={view.state}
          role={view.state === "error" ? "alert" : undefined}
        >
          {view.state === "off"
            ? t("productFeatures.off")
            : view.state === "no_code"
              ? t("productFeatures.noCode")
              : t("productFeatures.error", { detail: view.detail })}
        </p>
      </FoldCard>
    );
  const shown = shownFeatureValues(view.values, view.lists);
  // Volta de um envio que não salvou: o que foi digitado no quadro e não
  // chegou ao Sankhya aparece por cima do que está lá (a base continua a do
  // Sankhya, e o próximo "Salvar ficha" manda o digitado).
  const typed = failed ? await typedFeaturesDraft(user, product.id) : null;
  const kept = !!typed && featureChanges(shown, typed).length > 0;
  const values = kept ? { ...view.values, ...typed } : view.values;
  const extras: FormExtras = {
    fiscal: null,
    lines: [],
    lists: view.lists,
    groups: [],
    groupsFromSankhya: false,
    registry: {
      canCreate: false,
      parents: [],
      labels: registryLabels(t),
      // Cor nova na lista do Sankhya: quem cadastra, como no Cadastrar produto.
      color: canCreateRegistry(user) ? colorCreateLabels(t) : null,
    },
    family: null,
    groupLabels: registrationGroupLabels(t),
  };
  return (
    <FoldCard title={title(t)} fold="features" defaultOpen>
      <div className="space-y-2" data-product-features="ready">
        <p className="text-xs text-zinc-500">
          {t("productFeatures.hint", { code: view.code })}
        </p>
        {kept && (
          <div data-product-features-typed>
            <Alert tone="warning">{t("productFeatures.typedKept")}</Alert>
          </div>
        )}
        {/* A base da comparação: o que o quadro mostrou ao abrir. */}
        <input type="hidden" name="features.on" value="1" />
        <input
          type="hidden"
          name="features.base"
          value={JSON.stringify(shown)}
        />
        <CompactRegistrationFields
          fields={FEATURE_FIELDS}
          values={values}
          columns={view.columns}
          extras={extras}
          t={t}
        />
      </div>
    </FoldCard>
  );
}

/** Enquanto o Sankhya responde: o quadro no lugar, com o aviso. */
export function ProductFeaturesLoading({ t }: { t: Translate }) {
  return (
    <FoldCard title={title(t)} fold="features" defaultOpen>
      <p
        className="animate-pulse text-sm text-zinc-500"
        data-product-features="loading"
      >
        {t("productFeatures.loading")}
      </p>
    </FoldCard>
  );
}
