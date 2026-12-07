"use server";

import { z } from "zod";
import { SHEET_CURRENCIES, SHEET_INCOTERMS } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { parseNumberInput } from "@/lib/number-input";
import {
  DEFAULT_BATCH_TEMPLATE,
  batchProgress,
  type BookingBatchRules,
} from "@/lib/booking-batch";
import { requireUser, run, str } from "./helpers";

/*
 * Importar vários books (dono, 05/12/2026; docs/BOOKING.md, "Importar vários
 * books"): criar a carga (origem + regras → plano), refazer o plano, rodar o
 * próximo book (a tela chama um por vez), tentar de novo os com erro e parar.
 * O serviço confere a Wellmix e a tela Booking.
 */

const LIST = "/app/booking/batch";
const detail = (id: string) => `${LIST}/${id}`;
const ID = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const FILE_KEY = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/);

function rulesOf(form: FormData): BookingBatchRules {
  const parsed = z
    .object({
      nameTemplate: z
        .string()
        .trim()
        .max(120)
        .regex(/^[A-Za-z_ ]*$/),
      currency: z.enum(SHEET_CURRENCIES).nullable(),
      incoterm: z.enum(SHEET_INCOTERMS),
      supplierId: ID.nullable(),
    })
    .parse({
      nameTemplate: str(form, "nameTemplate").replace(/\s+/g, ""),
      currency: str(form, "currency") || null,
      incoterm: str(form, "incoterm"),
      supplierId: str(form, "supplierId") || null,
    });
  const on = (key: string) => form.get(key) === "on";
  const exw = parseNumberInput(str(form, "exwValue"));
  return {
    nameTemplate: parsed.nameTemplate.toUpperCase() || DEFAULT_BATCH_TEMPLATE,
    joinParts: on("joinParts"),
    groupByStore: on("groupByStore"),
    groupByDay: on("groupByDay"),
    groupByType: on("groupByType"),
    currency: parsed.currency,
    incoterm: parsed.incoterm,
    exwValue:
      parsed.incoterm === "EXW" && exw !== null && Number.isFinite(exw)
        ? exw
        : null,
    // O nome vem do cadastro, no serviço.
    supplierId: parsed.supplierId,
    supplierName: null,
  };
}

export async function createBookingBatchAction(form: FormData) {
  const user = await requireUser();
  await run(LIST, async () => {
    const rules = rulesOf(form);
    const url = str(form, "driveUrl");
    const { createBookingBatch, BookingBatchError } =
      await import("@/lib/services/booking-batch");
    let source:
      | { kind: "drive"; url: string }
      | { kind: "zip"; fileKey: string; fileName: string | null };
    const uploaded = str(form, "uploadedFileId");
    const file = form.get("file");
    if (url)
      source = { kind: "drive", url: z.string().url().max(600).parse(url) };
    else if (uploaded)
      source = {
        kind: "zip",
        fileKey: FILE_KEY.parse(uploaded),
        fileName: str(form, "uploadedFileName") || null,
      };
    else if (file instanceof File && file.size > 0) {
      const stored = await getStore().putFile(
        new Uint8Array(await file.arrayBuffer()),
        file.name || "books.zip",
        "application/zip",
      );
      source = {
        kind: "zip",
        fileKey: stored.key,
        fileName: file.name || null,
      };
    } else throw new BookingBatchError("source_required");
    const batch = await createBookingBatch(user, { source, rules });
    return detail(batch.id);
  });
}

export async function replanBookingBatchAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "batchId"));
  await run(detail(id), async () => {
    const { replanBookingBatch } = await import("@/lib/services/booking-batch");
    await replanBookingBatch(user, id, rulesOf(form));
  });
}

export interface BatchStepResult {
  ok: boolean;
  /** Ainda há book na fila (a tela chama de novo). */
  more: boolean;
  done: number;
  total: number;
  error?: string;
}

/** "Começar a carga": a carga passa a rodar no servidor. */
export async function startBookingBatchAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "batchId"));
  await run(detail(id), async () => {
    const { startBookingBatch } = await import("@/lib/services/booking-batch");
    await startBookingBatch(user, id);
  });
}

/**
 * Andamento da carga (a tela pergunta de tempos em tempos). Quem importa é
 * o servidor; uma aba antiga que ainda chama este passo só dá o toque para
 * a rodada começar, sem importar nada por conta própria (nunca dois ao
 * mesmo tempo).
 */
export async function runBookingBatchStepAction(
  batchId: string,
): Promise<BatchStepResult> {
  try {
    const user = await requireUser();
    const id = ID.parse(batchId);
    const { getBatch, kickBookingBatch } =
      await import("@/lib/services/booking-batch");
    const batch = await getBatch(user, id);
    if (batch.status === "running") kickBookingBatch();
    const progress = batchProgress(batch.books);
    return {
      ok: true,
      more:
        (batch.status === "running" || batch.status === "ready") &&
        progress.pending + progress.running > 0,
      done: progress.done + progress.error,
      total: progress.total,
    };
  } catch (error) {
    return {
      ok: false,
      more: false,
      done: 0,
      total: 0,
      error: error instanceof Error ? error.message.slice(0, 60) : "unexpected",
    };
  }
}

export async function retryBookingBatchAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "batchId"));
  await run(detail(id), async () => {
    const { retryBatchErrors } = await import("@/lib/services/booking-batch");
    const { kickBookingBatch } = await import("@/lib/services/booking-batch");
    await retryBatchErrors(user, id);
    kickBookingBatch();
  });
}

export async function cancelBookingBatchAction(form: FormData) {
  const user = await requireUser();
  const id = ID.parse(str(form, "batchId"));
  await run(detail(id), async () => {
    const { cancelBookingBatch } = await import("@/lib/services/booking-batch");
    await cancelBookingBatch(user, id);
  });
}
