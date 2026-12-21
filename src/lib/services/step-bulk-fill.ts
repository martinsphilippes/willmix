import "server-only";
import { getStore } from "@/lib/db";
import type { Document, Requirement, User } from "@/lib/db/schema";
import { canViewOrder, ForbiddenError } from "@/lib/auth/permissions";
import { laneKey } from "@/lib/purchase-lanes";
import {
  BULK_FILL_MAX,
  bulkFillKind,
  parseBulkDate,
  parseBulkNumber,
  type BulkFillResult,
} from "@/lib/step-bulk-fill";

/*
 * Preenchimento em massa da tabela de produtos do passo (dono, 17/12/2026,
 * passo Embalagem; docs/FLOW_MENU.md, "Preenchimento em massa"): o valor ou
 * o arquivo informado uma vez vale para cada produto marcado, pelo mesmo
 * envio do item de sempre (`submitRequirement`: quem pode, a raia, o marco
 * liberado, os avisos). Desde 17/12/2026 (dono) também altera o que já foi
 * preenchido (o valor novo, ou o arquivo novo como a versão principal, como
 * o "Editar" do "Já feito"). O arquivo sobe uma vez; cada produto ganha o
 * seu documento com o mesmo arquivo (`shareDocumentFile`). Fica de fora o
 * marcado que quem envia não pode preencher.
 */

export class BulkFillError extends Error {}

export interface BulkFillInput {
  stepId: string;
  orderId: string;
  lane: string;
  itemIds: readonly string[];
  /** Coluna de número: o pedido mínimo ou o prazo, como digitado. */
  value?: string | null;
  /** Coluna de arquivo: o arquivo do formulário ou o já subido direto. */
  file?: File | null;
  uploadedFileId?: string | null;
  uploadedPhotoId?: string | null;
}

export async function bulkFillLane(
  user: User,
  input: BulkFillInput,
): Promise<BulkFillResult> {
  const kind = bulkFillKind(input.stepId, input.lane);
  if (!kind) throw new BulkFillError("bulk_lane");
  const itemIds = [...new Set(input.itemIds)].slice(0, BULK_FILL_MAX);
  if (!itemIds.length) throw new BulkFillError("bulk_none_selected");
  const store = getStore();
  const order = await store.get("orders", input.orderId);
  if (!order || !canViewOrder(user, order)) throw new ForbiddenError();
  const requirements = await store.list("requirements", {
    filter: { orderId: order.id },
  });
  const byKey = new Map(requirements.map((r) => [r.key, r]));
  const { canSubmitRequirement } = await import("@/lib/workflow/engine");
  const targets: Requirement[] = [];
  let skipped = 0;
  for (const itemId of itemIds) {
    const r = byKey.get(laneKey(input.lane, itemId));
    if (r && canSubmitRequirement(user, order, r)) targets.push(r);
    else skipped++;
  }
  if (!targets.length) throw new BulkFillError("bulk_nothing_open");
  // Pedido de compra: a raia é de quem recebe a tarefa (antes de subir).
  if (order.flow === "supplier_request") {
    const { assertLaneActor } = await import("./cert-art-routing");
    for (const r of targets) await assertLaneActor(user, order, r);
  }

  const { submitRequirement } = await import("@/lib/workflow/engine");
  let filled = 0;
  let failed = 0;
  let error: string | null = null;
  const fail = (e: unknown) => {
    failed++;
    error ??=
      e instanceof Error && /^[a-z][a-z0-9_]{1,59}$/.test(e.message)
        ? e.message
        : "unexpected";
    if (error === "unexpected") console.error("bulkFillLane", e);
  };

  if (kind === "number") {
    const n = parseBulkNumber(input.lane, input.value ?? "");
    if (n === null)
      throw new BulkFillError(
        input.lane.startsWith("moq") ? "invalid_moq" : "invalid_lead_time",
      );
    for (const r of targets) {
      try {
        await submitRequirement(user, r.id, { value: String(n) });
        filled++;
      } catch (e) {
        fail(e);
      }
    }
    return { filled, skipped, failed, error };
  }

  if (kind === "date") {
    const day = parseBulkDate(input.value ?? "");
    if (!day) throw new BulkFillError("date_invalid");
    for (const r of targets) {
      try {
        await submitRequirement(user, r.id, { value: day });
        filled++;
      } catch (e) {
        fail(e);
      }
    }
    return { filled, skipped, failed, error };
  }

  // Arquivo: sobe uma vez (no primeiro produto) e os outros ganham o mesmo
  // arquivo. Todos os documentos nascem antes dos envios: um envio recusado
  // tira só o documento dele, e o arquivo fica enquanto outro o usa.
  const docs = await import("./documents");
  const typeOf = (r: Requirement) =>
    r.type === "photo" ? ("photo" as const) : ("other" as const);
  const first = targets[0];
  const target = (r: Requirement) => ({
    orderId: order.id,
    requirementId: r.id,
    type: typeOf(r),
  });
  let source: Document;
  if (input.file instanceof File && input.file.size > 0) {
    if (kind === "photo" && !(input.file.type ?? "").startsWith("image/"))
      throw new BulkFillError("mime");
    if (kind === "video" && !(input.file.type ?? "").startsWith("video/"))
      throw new BulkFillError("mime");
    source = await docs.uploadDocument(user, input.file, target(first));
  } else if (input.uploadedPhotoId && kind !== "video") {
    source = await docs.registerUploadedPhoto(
      user,
      input.uploadedPhotoId,
      target(first),
    );
  } else if (input.uploadedFileId && (kind === "file" || kind === "video")) {
    source = await docs.registerUploadedDocument(
      user,
      input.uploadedFileId,
      target(first),
    );
  } else throw new BulkFillError("document_required");
  const documentOf = new Map<string, string>([[first.id, source.id]]);
  for (const r of targets.slice(1)) {
    const copy = await docs.shareDocumentFile(user, source, target(r));
    documentOf.set(r.id, copy.id);
  }
  for (const r of targets) {
    const documentId = documentOf.get(r.id)!;
    try {
      await submitRequirement(user, r.id, { documentId });
      filled++;
    } catch (e) {
      fail(e);
      await docs
        .discardRequirementUpload(r.id, documentId)
        .catch((cleanup: unknown) =>
          console.error("bulkFillLane: limpeza", cleanup),
        );
    }
  }
  return { filled, skipped, failed, error };
}
