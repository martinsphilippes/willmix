import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getStore } from "@/lib/db";
import { canViewOrder } from "@/lib/auth/permissions";
import { canOpen } from "@/lib/auth/screens";
import { artworkDocuments } from "@/lib/services/artwork";
import { audit } from "@/lib/services/audit";
import { safeZipNames, zipStream } from "@/lib/zip-stream";
import { recordStepDownloadLater } from "@/lib/services/step-touch";

export const dynamic = "force-dynamic";

/** Baixar todas as artes do pedido (zip): só o que o usuário pode abrir. */
export async function GET(
  request: Request,
  context: RouteContext<"/api/orders/[id]/artwork">,
) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const store = getStore();
  const order = await store.get("orders", id);
  // Sem a tela Pedidos no perfil, o zip também não sai (como no pedido de compra).
  if (!order || !canOpen(user, "orders") || !canViewOrder(user, order))
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  const docs = await artworkDocuments(user, order);
  if (!docs.length)
    return NextResponse.json({ error: "empty" }, { status: 404 });
  await audit(
    user,
    "artwork.download_all",
    "order",
    order.id,
    `Baixou ${docs.length} arquivo(s) de arte`,
  );
  const names = safeZipNames(
    docs.map((d) =>
      // Arquivo de passo no zip das artes só o selo de certificação.
      d.type === "import_step"
        ? `selo-certificacao-${d.name}`
        : `${d.type}-v${d.version}-${d.name}`,
    ),
  );
  const body = zipStream(
    docs.map((doc, i) => ({
      name: names[i],
      open: async () => (await store.streamFile(doc.storageKey))?.body ?? null,
    })),
  );
  // 1º download do passo (docs/STEP_TOUCHES.md): sem a tela de origem, na Arte.
  recordStepDownloadLater({
    user,
    request,
    target: `artwork.zip:${order.id}`,
    label: `artes-pedido-${order.number}.zip`,
    fallback: {
      stepId: "order/art",
      subject: "order",
      subjectId: order.id,
      itemId: null,
      screen: "step",
    },
  });
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="artes-pedido-${order.number}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
