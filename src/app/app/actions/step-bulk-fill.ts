"use server";

import { z } from "zod";
import { assertScreen } from "@/lib/auth/screens";
import { dieCutHref } from "@/lib/die-cut-step";
import { BULK_FILL_MAX, BULK_FILL_STEPS } from "@/lib/step-bulk-fill";
import {
  errorCode,
  flowReturnTo,
  requireUser,
  run,
  str,
  withQuery,
} from "./helpers";

/*
 * Preenchimento em massa da tabela de produtos do passo (dono, 17/12/2026,
 * passo Embalagem; docs/FLOW_MENU.md, "Preenchimento em massa"): os produtos
 * marcados, a coluna e o número ou o arquivo. O serviço confere quem pode,
 * produto a produto, pelo envio do item de sempre. Volta para a tela de
 * onde veio (o pedido no passo ou o quadro Die Cut) com o resultado
 * (`?bulk=<gravados>.<já feitos>.<falhas>` e, com falha, `bulkError`; a
 * recusa também volta em `bulkError`, não em `error`, que a tela do passo usa
 * para os quadros dela).
 */

const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const FILE_ID = /^[A-Za-z0-9_.-]{1,64}$/;

export async function bulkFillStepAction(form: FormData) {
  const user = await requireUser();
  const orderId = str(form, "orderId");
  const flow = flowReturnTo(form);
  const back = flow ?? (ID.test(orderId) ? dieCutHref(orderId) : "/app");
  await run(back, async () => {
    try {
      return await fill();
    } catch (error) {
      return withQuery(back, "bulkError", errorCode(back, error));
    }
  });

  async function fill() {
    assertScreen(user, "orders");
    const input = z
      .object({
        stepId: z.enum(BULK_FILL_STEPS),
        orderId: z.string().regex(ID),
        lane: z.string().regex(/^[a-z_]{2,40}$/),
        itemIds: z.array(z.string().regex(ID)).min(1).max(BULK_FILL_MAX),
        value: z.string().max(20).nullable(),
        uploadedFileId: z.string().regex(FILE_ID).nullable(),
        uploadedPhotoId: z.string().regex(FILE_ID).nullable(),
      })
      .parse({
        stepId: str(form, "stepId"),
        orderId,
        lane: str(form, "lane"),
        itemIds: form
          .getAll("itemId")
          .filter((v): v is string => typeof v === "string" && !!v),
        value: str(form, "value") || null,
        uploadedFileId: str(form, "uploadedFileId") || null,
        uploadedPhotoId: str(form, "uploadedPhotoId") || null,
      });
    const file = form.get("file");
    const { bulkFillLane } = await import("@/lib/services/step-bulk-fill");
    const result = await bulkFillLane(user, {
      ...input,
      file: file instanceof File && file.size > 0 ? file : null,
    });
    const done = withQuery(
      back,
      "bulk",
      `${result.filled}.${result.skipped}.${result.failed}`,
    );
    return result.error ? withQuery(done, "bulkError", result.error) : done;
  }
}
