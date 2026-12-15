import "server-only";

import { getStore } from "@/lib/db";
import type { ProjectDoc } from "@/lib/db/schema";
import {
  examLockActive,
  GUIDE_COLLECTIONS,
  GUIDE_EXAM_LOCK_SECONDS,
} from "@/lib/guide";

/*
 * Banco do Guia Wellmix no portal (docs/GUIDE.md): as lições, a
 * configuração, as conversas de cada login e a trava da prova final, como
 * documentos da tabela `project_docs` (a mesma do quadro da Gestão do
 * projeto, em coleções próprias `guia-*`; nenhuma coluna nova).
 */

const rowId = (collection: string, docId: string) => `${collection}.${docId}`;

/** Teto de um documento (uma conversa longa com as respostas). */
export const GUIDE_MAX_DOC_BYTES = 400_000;

async function findDoc(collection: string, docId: string) {
  const store = getStore();
  const byId = await store.get("project_docs", rowId(collection, docId));
  if (byId) return byId;
  const [row] = await store.list("project_docs", {
    filter: { collection, docId },
    limit: 1,
  });
  return row ?? null;
}

export async function guideGet(
  collection: string,
  docId: string,
): Promise<Record<string, unknown> | null> {
  const row = await findDoc(collection, docId);
  return row ? (row.data ?? {}) : null;
}

export async function guideSet(
  collection: string,
  docId: string,
  data: Record<string, unknown>,
) {
  if (JSON.stringify(data).length > GUIDE_MAX_DOC_BYTES)
    throw new Error("too_large");
  const store = getStore();
  const row = await findDoc(collection, docId);
  if (row) await store.update("project_docs", row.id, { data });
  else
    await store.create("project_docs", {
      id: rowId(collection, docId),
      collection,
      docId,
      data,
    });
}

export async function guideUpdate(
  collection: string,
  docId: string,
  patch: Record<string, unknown>,
) {
  const current = await guideGet(collection, docId);
  if (!current) throw new Error("not_found");
  await guideSet(collection, docId, { ...current, ...patch });
}

export async function guideRemove(collection: string, docId: string) {
  const row = await findDoc(collection, docId);
  if (row) await getStore().remove("project_docs", row.id);
}

export async function guideList(collection: string) {
  const rows = await getStore().list("project_docs", {
    filter: { collection },
  });
  return rows
    .map((r: ProjectDoc) => ({ id: r.docId, data: r.data ?? {} }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/* ------------------------- prova final aberta ------------------------- */

/** O player avisou que a prova final está aberta (ou que fechou). */
export async function setGuideExamLock(userId: string, open: boolean) {
  if (!open) return guideRemove(GUIDE_COLLECTIONS.lock, userId);
  const until = new Date(
    Date.now() + GUIDE_EXAM_LOCK_SECONDS * 1000,
  ).toISOString();
  await guideSet(GUIDE_COLLECTIONS.lock, userId, { until });
}

/** A prova final deste login está aberta agora? (o Guia não responde) */
export async function guideExamLocked(userId: string): Promise<boolean> {
  const lock = await guideGet(GUIDE_COLLECTIONS.lock, userId).catch(() => null);
  return examLockActive(lock?.until);
}
