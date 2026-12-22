import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { SANKHYA_PATH, SANKHYA_REGISTRATION_PATH } from "@/lib/nav";
import { LinkTabs } from "@/components/link-tabs";
import { LinkButton, PageHeader } from "@/components/ui";

/*
 * Integração Sankhya (dono, 02/12/2026; docs/SETTINGS.md): item próprio do
 * menu, logo abaixo de Configurações e independente delas. A tela tem o
 * título dela e a barra só com as abas do Sankhya (a aba "Geral", que
 * voltava às Configurações, saiu): Integração (credenciais, códigos do ERP e
 * testes), Carga (mapeamento, amostra e a rodada diária), Pedidos (ensaio e
 * carga), Condições de pagamento, Processos e Explorar dados (dicionário,
 * consultas, SQL e gravações avulsas). Desde 03/12/2026: Integração (com o
 * SQL), Carga (rodada diária, cadastros e pedidos) e Processos; Condições de
 * pagamento virou item de Cadastros (/app/payment-conditions). Os endereços são os de sempre
 * (/app/settings/sankhya?tab=…); só o administrador abre.
 */

export type SankhyaTab = "integration" | "load" | "process";

const TABS: Array<{ key: SankhyaTab; href: string }> = [
  { key: "integration", href: SANKHYA_PATH },
  { key: "load", href: `${SANKHYA_PATH}?tab=load` },
  { key: "process", href: `${SANKHYA_PATH}?tab=process` },
];

/** O que a aba aberta trata, embaixo do título da tela. */
const SUBTITLE: Record<SankhyaTab, DictionaryKey> = {
  integration: "sankhyaInt.subtitle",
  load: "sankhyaLoad.title",
  process: "processes.subtitle",
};

/** Título da tela, o atalho para os campos do cadastro de produto e as abas. */
export function SankhyaHeader({
  t,
  active,
}: {
  t: Translate;
  active: SankhyaTab;
}) {
  return (
    <>
      <PageHeader
        title={t("sankhyaInt.title")}
        subtitle={t(SUBTITLE[active])}
        actions={
          // De-para dos campos e tabelas das listas do Cadastrar produto
          // (docs/PRODUCT_REGISTRATION.md): tela da mesma área.
          <LinkButton
            href={SANKHYA_REGISTRATION_PATH}
            variant="secondary"
            data-sankhya-registration-link
          >
            {t("settingsTabs.sankhya.registration")}
          </LinkButton>
        }
      />
      <LinkTabs
        label={t("sankhyaInt.title")}
        data-settings-tabs=""
        tabs={TABS.map((tab) => ({
          id: tab.key,
          href: tab.href,
          active: active === tab.key,
          label: t(`settingsTabs.sankhya.tab.${tab.key}` as DictionaryKey),
          data: { "data-settings-tab": tab.key },
        }))}
      />
    </>
  );
}
