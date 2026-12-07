import type { Translate } from "@/i18n";
import type { User } from "@/lib/db";
import { Alert, Card } from "@/components/ui";
import { getSankhyaConfigStatus } from "@/lib/integrations/sankhya-settings";
import { FullLoadCard } from "./_full";
import { DailyCard } from "./_daily";
import { OrdersLoadCard } from "./_orders";

/*
 * Aba Carga do Sankhya (só o administrador; docs/SANKHYA.md): a rodada
 * diária automática, a carga dos cadastros e a carga dos pedidos.
 * Limpeza de 03/12/2026 (dono): saíram a amostra e o mapeamento campo a campo
 * de cada entidade (eram da fase de teste; o de-para continua no código, em
 * src/lib/integrations/sankhya-mapping.ts) e a aba Pedidos virou o quadro da
 * carga dos pedidos, aqui.
 */

type Params = Record<string, string | string[] | undefined>;

export async function LoadTab({
  t,
  q,
  user,
}: {
  t: Translate;
  q: Params;
  user: User;
}) {
  const status = await getSankhyaConfigStatus();
  if (!status.config)
    return (
      <Card title={t("sankhyaLoad.title")}>
        <Alert tone="warning">{t("sankhyaInt.needConfig")}</Alert>
      </Card>
    );
  return (
    <div className="grid gap-4">
      <DailyCard t={t} q={q} />
      <FullLoadCard t={t} q={q} />
      <OrdersLoadCard t={t} q={q} user={user} />
    </div>
  );
}
