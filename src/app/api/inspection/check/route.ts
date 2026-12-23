import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import {
  INSPECTION_CHECK_FIELDS,
  parseSheetValue,
  systemFor,
  withinTolerance,
} from "@/lib/inspection-sheet";

export const dynamic = "force-dynamic";

/*
 * Conferência cega (dono, 20/12/2026; docs/INSPECTION_SHEET.md, seção 10.9):
 * o Supplier não vê o que o portal tem, mas sabe na hora se o que digitou
 * bate (5%, ou o código igual). A tela pergunta aqui; a resposta é só
 * "bate" ou "não bate", nunca o valor do portal.
 */
const Body = z.object({
  orderId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/),
  itemId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/),
  field: z.enum(INSPECTION_CHECK_FIELDS),
  value: z.string().max(40),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ out: false });
  const { orderId, itemId, field, value } = parsed.data;
  const { inspectionSheetView } =
    await import("@/lib/services/inspection-sheet");
  const view = await inspectionSheetView(user, orderId);
  const line = view?.lines.find((l) => l.item.id === itemId);
  if (!view || !line || !view.canFill) return NextResponse.json({ out: false });
  let typed: string | number | null = null;
  try {
    typed = parseSheetValue(field, value);
  } catch {
    return NextResponse.json({ out: false });
  }
  const out = !withinTolerance(
    field,
    typed,
    systemFor(line.row, field, typed, line.row.cells[field].system),
  );
  return NextResponse.json(
    { out },
    { headers: { "Cache-Control": "no-store" } },
  );
}
