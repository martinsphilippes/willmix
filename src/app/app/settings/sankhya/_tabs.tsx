import Link from "next/link";
import type { Translate } from "@/i18n";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { SANKHYA_PATH, SANKHYA_REGISTRATION_PATH } from "@/lib/nav";
import { LinkButton, PageHeader, cx } from "@/components/ui";

/*
 * Integração Sankhya (dono, 02/12/2026; docs/SETTINGS.md): item próprio do
 * menu, logo abaixo de Configurações e independente delas. A tela tem o
 * título dela e a barra só com as abas do Sankhya (a aba "Geral", que
 * voltava às Configurações, saiu): Integração (credenciais, códigos do ERP e
 * testes), Carga (mapeamento, amostra e a rodada diária), Pedidos (ensaio e
 * carga), Condições de pagamento, Processos e Explorar dados (dicionário,
 * consultas, SQL e gravações avulsas). Os endereços são os de sempre
 * (/app/settings/sankhya?tab=…); só o administrador abre.
 */

export type SankhyaTab =
  "integration" | "load" | "orders" | "payment" | "process" | "explore";

const TABS: Array<{ key: SankhyaTab; href: string }> = [
  { key: "integration", href: SANKHYA_PATH },
  { key: "load", href: `${SANKHYA_PATH}?tab=load` },
  { key: "orders", href: `${SANKHYA_PATH}?tab=orders` },
  { key: "payment", href: `${SANKHYA_PATH}?tab=payment` },
  { key: "process", href: `${SANKHYA_PATH}?tab=process` },
  { key: "explore", href: `${SANKHYA_PATH}?tab=explore` },
];

/** O que a aba aberta trata, embaixo do título da tela. */
const SUBTITLE: Record<SankhyaTab, DictionaryKey> = {
  integration: "sankhyaInt.subtitle",
  load: "sankhyaLoad.title",
  orders: "sankhyaOrders.subtitle",
  payment: "paymentConditions.subtitle",
  process: "processes.subtitle",
  explore: "sankhya.subtitle",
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
      <nav
        aria-label={t("sankhyaInt.title")}
        className="mb-3 flex flex-wrap gap-2"
        data-settings-tabs
      >
        {TABS.map((tab) => (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active === tab.key ? "page" : undefined}
            data-settings-tab={tab.key}
            className={cx(
              "rounded-full border px-3 py-1.5 text-sm font-medium transition",
              active === tab.key
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-zinc-200 bg-white text-zinc-700 hover:border-brand-300 hover:text-brand-700",
            )}
          >
            {t(`settingsTabs.sankhya.tab.${tab.key}` as DictionaryKey)}
          </Link>
        ))}
      </nav>
    </>
  );
}
