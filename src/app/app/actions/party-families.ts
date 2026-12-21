"use server";

import { z } from "zod";
import { getStore } from "@/lib/db";
import { assertWellmix } from "@/lib/auth/permissions";
import { requireUser, run, str, withQuery } from "./helpers";

/*
 * Grupo de produto (família) do parceiro (dono, 18/11/2026;
 * docs/PARTNER_FAMILIES.md): atualizar o cadastro de famílias pelo Sankhya
 * (administrador). As famílias do parceiro gravam pelo Salvar da ficha de
 * Parceiros; as regras ficam no serviço (src/lib/services/product-families.ts).
 */

const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/**
 * Volta para a aba Grupo de produto da ficha de Parceiros. A ficha do
 * Fornecedor (/app/suppliers/<id>), que tinha a seção com formulário
 * próprio, saiu em 21/12/2026 (D7a); as famílias gravam pelo Salvar da
 * ficha em abas.
 */
async function partyBack(partyId: string): Promise<string> {
  const party = ID.safeParse(partyId).success
    ? await getStore().get("parties", partyId)
    : null;
  return party ? `/app/parties/${party.id}#families` : "/app/parties";
}

/** Atualizar o cadastro de famílias pelo Sankhya (administrador). */
export async function refreshPartyFamiliesAction(form: FormData) {
  const user = await requireUser();
  const back = await partyBack(str(form, "partyId"));
  await run(back, async () => {
    assertWellmix(user);
    const { refreshFamiliesFromSankhya } =
      await import("@/lib/services/product-families");
    const result = await refreshFamiliesFromSankhya(user);
    return withQuery(
      withQuery(back, "families", "synced"),
      "n",
      String(result.families),
    );
  });
}
