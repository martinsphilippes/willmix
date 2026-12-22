"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { REQUESTS_STAGE_PATH, requestsStageOf } from "@/lib/request-stage";
import { deleteRequests } from "@/lib/services/requests";
import { requireUser, run } from "./helpers";

/*
 * Excluir solicitações (uma ou várias) na lista. O serviço cancela só o que o
 * login pode ver e ainda não virou pedido; nada é apagado (auditoria guarda).
 */

const deleteSchema = z.array(z.string().min(1).max(64)).min(1).max(500);
/** Lote de onde veio a exclusão (página do lote): a tela volta para ele. */
const groupSchema = z
  .string()
  .regex(/^[\w-]{1,64}$/)
  .optional();

export async function deleteRequestsAction(form: FormData) {
  const user = await requireUser();
  const rawGroup = form.get("groupId");
  const groupId = groupSchema.safeParse(
    typeof rawGroup === "string" && rawGroup ? rawGroup : undefined,
  );
  const back =
    groupId.success && groupId.data
      ? `/app/requests/batch/${encodeURIComponent(groupId.data)}`
      : // Trade Sales ou Vendas TS: volta para a lista de onde saiu.
        REQUESTS_STAGE_PATH[requestsStageOf(form.get("stage"))];
  await run(back, async () => {
    assertScreen(user, "requests");
    const ids = deleteSchema.parse(
      form.getAll("ids").filter((v): v is string => typeof v === "string"),
    );
    const { deleted, skipped } = await deleteRequests(user, ids);
    if (deleted === 0) throw new Error("nothing_deleted");
    return `${back}?deleted=${deleted}${skipped ? `&skipped=${skipped}` : ""}`;
  });
}
