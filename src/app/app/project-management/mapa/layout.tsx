import { getT } from "@/i18n/server";
import {
  PM_MAP_MENU_PATH,
  PROJECT_MANAGEMENT_PATH,
} from "@/lib/project-management";
import { MapTabs } from "../_components/map-tabs";

/**
 * Mapa (dono, 14/12/2026; docs/PROJECT_MANAGEMENT.md, "Mapa no portal"): a
 * aba Mapa da Plataforma Wellmix v2 (o quadro do layout de cima, abaixo
 * destas abas) e "Passos no menu", com cada passo do Mapa e o item do menu
 * lateral em que ele é feito. O layout de cima já conferiu o acesso.
 */
export default async function ProjectMapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = await getT();
  return (
    <>
      <MapTabs
        label={t("pm.map.tabs")}
        tabs={[
          {
            id: "map",
            href: `${PROJECT_MANAGEMENT_PATH}/mapa`,
            label: t("pm.tab.mapa"),
          },
          { id: "menu", href: PM_MAP_MENU_PATH, label: t("pm.map.menuTab") },
        ]}
      />
      {children}
    </>
  );
}
