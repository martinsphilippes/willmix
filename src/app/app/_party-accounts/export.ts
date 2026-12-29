import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isWellmix } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { getT } from "@/i18n/server";
import {
  customerAccounts,
  customersCsv,
  emptyTotals,
} from "@/lib/services/customer-accounts";
import { canSeeMoney } from "@/lib/auth/function-access";
import {
  hasColumnFilters,
  legacyTextSearch,
  matchesColumnFilters,
  readColumnFilters,
} from "./filters";
import { brasiliaDay } from "@/lib/dates";

/** CSV da lista de clientes (a mesma busca e os mesmos filtros da tela). */
export async function exportAccounts(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isWellmix(user) || !canOpen(user, "parties"))
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  const t = await getT();
  const q = request.nextUrl.searchParams;
  const status = q.get("status");
  const filters = readColumnFilters((k) => q.get(k));
  const { rows: all } = await customerAccounts({
    q: (q.get("q") ?? "").slice(0, 120) || legacyTextSearch((k) => q.get(k)),
    status: status === "inactive" || status === "all" ? status : "active",
  });
  // Os mesmos filtros de coluna da lista (dono, 06/12/2026).
  const rows = hasColumnFilters(filters)
    ? all.filter(({ party }) => matchesColumnFilters(party, filters))
    : all;
  const money = canSeeMoney(user);
  const csv = customersCsv(
    money ? rows : rows.map((r) => ({ ...r, totals: emptyTotals() })),
    t("cust.csv.header").split(";"),
    { yes: t("cust.yes"), no: t("cust.no") },
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientes-${brasiliaDay()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
