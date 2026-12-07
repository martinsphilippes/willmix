"use server";

import { assertScreen } from "@/lib/auth/screens";
import { requireUser, run } from "./helpers";

/*
 * Cadastros → Materiais (dono, 03/12/2026): o catálogo é a Composição do
 * Sankhya (AD_COMPOSICOES). O portal não inclui, renomeia nem desativa
 * material; só lê de novo do Sankhya ("Atualizar do Sankhya", administrador
 * ou quem tem "Manter o catálogo de materiais"). O serviço confere quem pode.
 */
export async function refreshMaterialsAction() {
  const user = await requireUser();
  await run("/app/materials", async () => {
    assertScreen(user, "products");
    const { syncMaterialsFromSankhya } =
      await import("@/lib/services/materials");
    const r = await syncMaterialsFromSankhya(user, { refresh: true });
    if (r.skipped)
      return `/app/materials?skipped=${encodeURIComponent(r.skipped.slice(0, 120))}`;
    return `/app/materials?synced=${r.total}`;
  });
}
