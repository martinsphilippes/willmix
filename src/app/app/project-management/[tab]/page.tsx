import { notFound, redirect } from "next/navigation";
import {
  isPmTab,
  PM_OLD_TABS,
  PM_TABS,
  PROJECT_MANAGEMENT_PATH,
} from "@/lib/project-management";

/**
 * Uma aba da plataforma: a tela é o iframe do layout, que lê a aba pelo
 * endereço. Aqui só se confere que a aba existe; as abas que saíram do menu
 * em 01/12/2026 levam ao quadro.
 */
export default async function ProjectManagementTab({
  params,
}: PageProps<"/app/project-management/[tab]">) {
  const { tab } = await params;
  if (PM_OLD_TABS.includes(tab))
    redirect(`${PROJECT_MANAGEMENT_PATH}/${PM_TABS[0]}`);
  if (!isPmTab(tab)) notFound();
  return null;
}
