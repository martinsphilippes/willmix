import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { canOpen } from "@/lib/auth/screens";
import { brasiliaDay } from "@/lib/dates";
import { supplierTitles } from "@/lib/services/supplier-titles";
import { getT } from "@/i18n/server";
import type { DictionaryKey } from "@/i18n/dictionaries";
import { dashboardParty, readFinanceState } from "../../_components/scope";
import {
  matchesTitle,
  titleState,
  titlesInView,
} from "../../_components/title-rows";

export const dynamic = "force-dynamic";

/** Os títulos da leitura aberta em CSV, com os mesmos filtros da tela. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !canOpen(user, "partnerFinance"))
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  const url = request.nextUrl.searchParams;
  const sp: Record<string, string[]> = {};
  for (const k of new Set(url.keys())) sp[k] = url.getAll(k);
  const { party } = await dashboardParty(user, sp);
  if (!party?.sankhyaCode)
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  const t = await getT();
  const today = brasiliaDay(new Date());
  const rows = titlesInView(
    await supplierTitles(party.sankhyaCode),
    readFinanceState(sp),
    today,
  ).filter((x) => matchesTitle(x, (url.get("q") ?? "").trim()));
  const cell = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (typeof v === "number") s = s.replace(".", ",");
    // Texto que a planilha leria como fórmula.
    else if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    [
      "NUFIN",
      t("pdash.col.document"),
      "NUNOTA",
      "TRACK_ID",
      t("pdash.col.issued"),
      t("pdash.col.due"),
      t("pdash.col.paidAt"),
      t("pdash.col.state"),
      t("pdash.col.currency"),
      t("pdash.col.fx"),
      t("pdash.col.amount"),
      t("pdash.col.amountCurrency"),
      t("pdash.col.paid"),
      t("pdash.col.open"),
      t("pdash.col.openCurrency"),
    ],
    ...rows.map((r) => [
      r.nufin,
      r.document,
      r.nunota === null ? null : String(r.nunota),
      r.trackId,
      r.issuedAt,
      r.dueDate,
      r.paidAt,
      t(`pdash.flow.${titleState(r, today)}` as DictionaryKey),
      r.currency,
      r.fxRate,
      r.amountBrl,
      r.amountCurrency,
      r.paidBrl,
      r.openBrl,
      r.openCurrency,
    ]),
  ].map((line) => line.map(cell).join(";"));
  return new NextResponse(`\uFEFF${lines.join("\r\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="titulos-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
