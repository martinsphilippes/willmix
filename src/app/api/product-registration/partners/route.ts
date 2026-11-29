import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { searchParties } from "@/lib/services/party-search";
import { assertRegistration } from "@/lib/services/product-registration";

export const dynamic = "force-dynamic";

/**
 * Parceiros com código no Sankhya para o Cadastrar produto (técnico do
 * Sankhya, 28/11/2026: o Supplier vai em CODPARCFORN e a fábrica em CODFAB,
 * os dois pelo CODPARC). Busca Fornecedor, Trading, Supplier e Factory da
 * cópia dos parceiros do Sankhya no portal, pelo nome ou pelo código; o
 * valor escolhido é o código do Sankhya. Quem não tem código não aparece.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  try {
    if (!user) throw new Error("no_user");
    assertRegistration(user);
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const q = new URL(request.url).searchParams.get("q") ?? "";
  const found = await searchParties({
    type: ["supplier", "trading", "factory", "supplier_partner"],
    q,
    identifiers: true,
  });
  return NextResponse.json(
    {
      options: found
        .filter((o) => !!o.code)
        .map((o) => ({ id: o.code!, name: o.name, code: o.code })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
