import { notFound, redirect } from "next/navigation";
import { PAYMENT_CONDITIONS_PATH } from "@/lib/nav";
import { getCurrentUser } from "@/lib/auth/session";
import { requireScreen } from "@/lib/auth/guard";
import { getT } from "@/i18n/server";
import { one } from "./_shared";
import { SankhyaHeader } from "./_tabs";
import { IntegrationTab } from "./_integration";
import { LoadTab } from "./_load";
import { ProcessTab } from "./_process";

// Consultas ao ERP podem demorar (gateway + banco do cliente).
export const maxDuration = 60;

/*
 * Integração Sankhya (só o administrador; docs/SANKHYA.md). Item próprio do
 * menu desde 02/12/2026 (docs/SETTINGS.md), no endereço de sempre; o título e
 * as abas ficam em _tabs.tsx:
 * - Integração (padrão; _integration.tsx): credenciais, teste de
 *   autenticação, códigos do ERP em uso e o SQL somente leitura;
 * - Carga (?tab=load; _load.tsx): a rodada diária, a carga dos cadastros e a
 *   dos pedidos;
 * - Processos (?tab=process); ?tab=payment leva a Cadastros → Condições de
 *   pagamento (desde 03/12/2026).
 * Limpeza de 03/12/2026 (dono; docs/SANKHYA.md, "Limpeza da integração"):
 * a aba Explorar dados saiu (o SQL foi para a Integração) e a aba Pedidos
 * (ensaio) virou parte da Carga; os endereços antigos caem na aba que ficou.
 */

export default async function SankhyaPage({
  searchParams,
}: PageProps<"/app/settings/sankhya">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/app/settings/sankhya");
  requireScreen(user, "settings");
  if (user.role !== "admin") notFound();
  const t = await getT();
  const q = await searchParams;
  const tab = one(q.tab);

  if (tab === "process")
    return (
      <>
        <SankhyaHeader t={t} active="process" />
        <ProcessTab t={t} q={q} />
      </>
    );

  // Condições de pagamento: item de Cadastros (dono, 03/12/2026).
  if (tab === "payment") redirect(PAYMENT_CONDITIONS_PATH);

  if (tab === "load" || tab === "orders")
    return (
      <>
        <SankhyaHeader t={t} active="load" />
        <LoadTab t={t} q={q} user={user} />
      </>
    );

  return (
    <>
      <SankhyaHeader t={t} active="integration" />
      <IntegrationTab t={t} q={q} />
    </>
  );
}
