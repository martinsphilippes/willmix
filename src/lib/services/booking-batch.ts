import "server-only";

import type { User } from "@/lib/db";
import type { BookingBatch } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { assertWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import {
  batchProgress,
  nextBatchBook,
  planBatchBooks,
  templateHasType,
  type BookingBatchBook,
  type BookingBatchFile,
  type BookingBatchRules,
} from "@/lib/booking-batch";
import { audit } from "./audit";

/*
 * Importar vários books (dono, 05/12/2026; docs/BOOKING.md, "Importar vários
 * books"): a origem (pasta do Drive compartilhada com o link ou um .zip)
 * vira um plano pelas regras da carga e cada book nasce pela mesma
 * importação da tela "Importar book" (`createBookingLotFromSheet`), um por
 * vez: a tela da carga pede o próximo até acabar, e quem sai no meio
 * continua depois de onde parou.
 */

export class BookingBatchError extends Error {}

function assertBatchUser(user: User) {
  assertWellmix(user);
  assertScreen(user, "booking");
}

function checkRules(rules: BookingBatchRules) {
  if (!templateHasType(rules.nameTemplate))
    throw new BookingBatchError("batch_template_type");
  if (
    rules.incoterm === "EXW" &&
    !(
      rules.exwValue !== null &&
      Number.isFinite(rules.exwValue) &&
      rules.exwValue > 0
    )
  )
    throw new Error("booking_exw_value_required");
}

export type BatchSourceInput =
  | { kind: "drive"; url: string }
  | { kind: "zip"; fileKey: string; fileName: string | null };

/** Lista os arquivos da origem. */
async function sourceFiles(
  source: BatchSourceInput,
): Promise<BookingBatchFile[]> {
  if (source.kind === "drive") {
    const { listDriveFolder, DriveFolderError } =
      await import("./drive-folder");
    try {
      return await listDriveFolder(source.url);
    } catch (error) {
      if (error instanceof DriveFolderError)
        throw new BookingBatchError(error.message);
      throw new BookingBatchError("drive_fetch_failed");
    }
  }
  const stored = await getStore().getFile(source.fileKey);
  if (!stored?.bytes.length) throw new BookingBatchError("zip_required");
  const { zipEntryNames } = await import("./xlsx");
  let names: string[];
  try {
    names = zipEntryNames(stored.bytes);
  } catch {
    throw new BookingBatchError("zip_invalid");
  }
  const files = names
    .filter((n) => !n.endsWith("/") && !/(^|\/)(__MACOSX|\.)/.test(n))
    .map((n) => ({ ref: `zip:${n}`, name: n }));
  if (!files.length) throw new BookingBatchError("zip_empty");
  return files;
}

/**
 * Lê a origem e grava a carga com o plano (nada importado ainda). Devolve a
 * carga para a tela mostrar os books antes de começar.
 */
export async function createBookingBatch(
  user: User,
  input: { source: BatchSourceInput; rules: BookingBatchRules },
): Promise<BookingBatch> {
  assertBatchUser(user);
  checkRules(input.rules);
  const files = await sourceFiles(input.source);
  const { books, ignored } = planBatchBooks(files, input.rules);
  if (!books.length) throw new BookingBatchError("batch_no_books");
  const batch = await getStore().create("booking_batches", {
    status: "ready",
    source: input.source.kind,
    sourceUrl: input.source.kind === "drive" ? input.source.url : null,
    zipFileKey: input.source.kind === "zip" ? input.source.fileKey : null,
    zipName:
      input.source.kind === "zip"
        ? (input.source.fileName ?? "").slice(0, 255) || null
        : null,
    rules: input.rules,
    files,
    books,
    ignored,
    createdByUserId: user.id,
    startedAt: null,
    finishedAt: null,
  });
  await audit(
    user,
    "booking_batch.create",
    "booking_batch",
    batch.id,
    `Carga de vários books: ${files.length} arquivos, ${books.length} books no plano`,
  );
  return batch;
}

/** Refaz o plano com regras novas (só antes de começar). */
export async function replanBookingBatch(
  user: User,
  batchId: string,
  rules: BookingBatchRules,
): Promise<BookingBatch> {
  assertBatchUser(user);
  checkRules(rules);
  const batch = await getBatch(user, batchId);
  if (batch.status !== "ready") throw new BookingBatchError("batch_started");
  const { books, ignored } = planBatchBooks(batch.files, rules);
  if (!books.length) throw new BookingBatchError("batch_no_books");
  return getStore().update("booking_batches", batch.id, {
    rules,
    books,
    ignored,
  });
}

export async function getBatch(user: User, id: string): Promise<BookingBatch> {
  assertBatchUser(user);
  const batch = await getStore().get("booking_batches", id);
  if (!batch) throw new BookingBatchError("batch_not_found");
  return batch;
}

export async function listBookingBatches(user: User): Promise<BookingBatch[]> {
  assertBatchUser(user);
  return getStore().list("booking_batches", {
    orderBy: "createdAt",
    direction: "desc",
    limit: 30,
  });
}

/** Os bytes de uma planilha da origem, como um arquivo para a importação. */
async function fileOf(
  batch: BookingBatch,
  file: BookingBatchFile,
  zip: { bytes: Uint8Array | null },
): Promise<File | { url: string }> {
  const [kind, ...rest] = file.ref.split(":");
  const ref = rest.join(":");
  const base = file.name.replace(/^.*\//, "");
  if (kind === "gsheet")
    return { url: `https://docs.google.com/spreadsheets/d/${ref}/edit` };
  let bytes: Uint8Array | null = null;
  if (kind === "drive") {
    const { downloadDriveFile, DriveFolderError } =
      await import("./drive-folder");
    try {
      bytes = await downloadDriveFile(ref);
    } catch (error) {
      throw new BookingBatchError(
        error instanceof DriveFolderError
          ? error.message
          : "drive_fetch_failed",
      );
    }
  } else if (kind === "zip") {
    if (!zip.bytes) {
      const stored = batch.zipFileKey
        ? await getStore().getFile(batch.zipFileKey)
        : null;
      if (!stored?.bytes.length) throw new BookingBatchError("zip_required");
      zip.bytes = stored.bytes;
    }
    const { zipEntry } = await import("./xlsx");
    try {
      bytes = zipEntry(zip.bytes, ref);
    } catch {
      throw new BookingBatchError("zip_invalid");
    }
  }
  if (!bytes?.length) throw new BookingBatchError("batch_file_missing");
  return new File([new Uint8Array(bytes)], base || "book.xlsx", {
    type: /\.xls$/i.test(base)
      ? "application/vnd.ms-excel"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

const errorCodeOf = (error: unknown) =>
  (error instanceof Error && /^[a-z0-9_]{2,60}$/.test(error.message)
    ? error.message
    : "unexpected"
  ).slice(0, 60);

async function saveBook(
  batchId: string,
  index: number,
  patch: Partial<BookingBatchBook>,
  extra: Partial<
    Pick<BookingBatch, "status" | "startedAt" | "finishedAt">
  > = {},
) {
  // Relido antes de gravar: outra aba pode ter mexido em outro book.
  const store = getStore();
  const fresh = await store.get("booking_batches", batchId);
  if (!fresh) throw new BookingBatchError("batch_not_found");
  const books = fresh.books.map((b, i) =>
    i === index ? { ...b, ...patch } : b,
  );
  return store.update("booking_batches", batchId, { books, ...extra });
}

/**
 * Importa o próximo book da carga (um por chamada, para caber no tempo da
 * Vercel). Devolve a carga atualizada; sem nada a fazer, encerra a carga.
 */
export async function runNextBatchBook(
  user: User,
  batchId: string,
): Promise<BookingBatch> {
  const batch = await getBatch(user, batchId);
  if (batch.status === "cancelled" || batch.status === "done") return batch;
  const index = nextBatchBook(batch.books);
  const now = new Date().toISOString();
  if (index < 0) {
    const progress = batchProgress(batch.books);
    if (progress.running) return batch;
    const done = await getStore().update("booking_batches", batch.id, {
      status: "done",
      finishedAt: now,
    });
    await audit(
      user,
      "booking_batch.done",
      "booking_batch",
      batch.id,
      `Carga de vários books encerrada: ${progress.done} books criados, ${progress.error} com erro, ${progress.items} itens`,
    );
    return done;
  }
  const book = batch.books[index];
  await saveBook(
    batch.id,
    index,
    { status: "running", startedAt: now, error: null },
    batch.status === "ready" ? { status: "running", startedAt: now } : {},
  );
  try {
    const zip = { bytes: null as Uint8Array | null };
    const sources = [];
    for (const file of book.files) sources.push(await fileOf(batch, file, zip));
    const { createBookingLotFromSheet } = await import("./booking-lots");
    const rules = batch.rules;
    const lot = await createBookingLotFromSheet(user, sources, {
      defaultCurrency: rules.currency,
      storeNumber: book.store,
      supplierName: null,
      supplierFromSheet: true,
      itemType: book.itemType,
      incoterm: rules.incoterm,
      exwValue: rules.incoterm === "EXW" ? rules.exwValue : null,
    });
    return await saveBook(batch.id, index, {
      status: "done",
      lotId: lot.id,
      lotNumber: lot.number,
      items: lot.itemCount,
      error: null,
      finishedAt: new Date().toISOString(),
    });
  } catch (error) {
    return await saveBook(batch.id, index, {
      status: "error",
      error: errorCodeOf(error),
      finishedAt: new Date().toISOString(),
    });
  }
}

/** Os books com erro voltam à fila (depois de corrigir o arquivo ou o limite). */
export async function retryBatchErrors(
  user: User,
  batchId: string,
): Promise<BookingBatch> {
  const batch = await getBatch(user, batchId);
  if (batch.status === "cancelled")
    throw new BookingBatchError("batch_cancelled");
  const books = batch.books.map((b) =>
    b.status === "error"
      ? { ...b, status: "pending" as const, error: null }
      : b,
  );
  return getStore().update("booking_batches", batch.id, {
    books,
    status: "running",
    finishedAt: null,
  });
}

/** Para a carga: os books que faltam ficam de fora; os criados continuam. */
export async function cancelBookingBatch(
  user: User,
  batchId: string,
): Promise<BookingBatch> {
  const batch = await getBatch(user, batchId);
  if (batch.status === "done" || batch.status === "cancelled") return batch;
  const books = batch.books.map((b) =>
    b.status === "pending" ? { ...b, status: "skipped" as const } : b,
  );
  const out = await getStore().update("booking_batches", batch.id, {
    books,
    status: "cancelled",
    finishedAt: new Date().toISOString(),
  });
  await audit(
    user,
    "booking_batch.cancel",
    "booking_batch",
    batch.id,
    "Carga de vários books parada",
  );
  return out;
}
