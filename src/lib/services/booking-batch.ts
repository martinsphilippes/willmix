import "server-only";

import type { User } from "@/lib/db";
import type { BookingBatch } from "@/lib/db/schema";
import { getStore } from "@/lib/db";
import { assertWellmix } from "@/lib/auth/permissions";
import { assertScreen } from "@/lib/auth/screens";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import {
  batchBookFileName,
  batchProgress,
  nextBatchBook,
  planBatchBooks,
  templateHasType,
  type BookingBatchBook,
  type BookingBatchFile,
  type BookingBatchRules,
} from "@/lib/booking-batch";
import { audit } from "./audit";
import { setRawSetting } from "@/lib/settings";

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

/**
 * O Supplier escolhido na carga: um parceiro ativo Supplier/Trading. Grava o
 * nome dele nas regras (vai para o "Nome do supplier" de cada book e acha o
 * parceiro do cadastro, como no "Importar book").
 */
async function withSupplier(
  rules: BookingBatchRules,
): Promise<BookingBatchRules> {
  if (!rules.supplierId)
    return { ...rules, supplierId: null, supplierName: null };
  const party = await getStore().get("parties", rules.supplierId);
  const { isBookSupplier } = await import("@/lib/booking-lots");
  if (!party || !party.active || !isBookSupplier(party))
    throw new BookingBatchError("batch_supplier_invalid");
  return { ...rules, supplierName: party.name };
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
  input = { ...input, rules: await withSupplier(input.rules) };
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
  rules = await withSupplier(rules);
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
  // Já está no portal (carga repetida, ou a anterior caiu depois de criar o
  // book): liga a ele, sem criar outro.
  const existing = await existingLotFor(user, book);
  if (existing)
    return await saveBook(
      batch.id,
      index,
      {
        status: "done",
        lotId: existing.id,
        lotNumber: existing.number,
        items: existing.itemCount,
        bookItemType: existing.itemType ?? null,
        error: null,
        reused: true,
        startedAt: book.startedAt ?? now,
        finishedAt: now,
      },
      batch.status === "ready" ? { status: "running", startedAt: now } : {},
    );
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
    // O tipo do nome do arquivo, traduzido para o português (dono,
    // 05/12/2026).
    const { translateItemType } = await import("./item-type-translation");
    const bookItemType = await translateItemType(book.itemType);
    const lot = await createBookingLotFromSheet(user, sources, {
      defaultCurrency: rules.currency,
      storeNumber: book.store,
      // O Supplier escolhido na carga; sem ele, o de dentro da planilha.
      supplierName: rules.supplierName ?? null,
      supplierFromSheet: !rules.supplierName,
      itemType: bookItemType,
      incoterm: rules.incoterm,
      exwValue: rules.incoterm === "EXW" ? rules.exwValue : null,
    });
    return await saveBook(batch.id, index, {
      status: "done",
      lotId: lot.id,
      lotNumber: lot.number,
      items: lot.itemCount,
      bookItemType,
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

/**
 * O book do portal que já veio destes arquivos e desta loja (fora os
 * cancelados). Um book com menos itens do que a planilha deu é o de
 * uma importação que caiu no meio: vai para Cancelado (nada é apagado) e a
 * carga importa de novo, inteiro.
 */
async function existingLotFor(user: User, book: BookingBatchBook) {
  const fileName = batchBookFileName(book);
  if (!fileName) return null;
  const store = getStore();
  const same = (a: string | null | undefined, b: string | null | undefined) =>
    (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
  const lots = (await store.list("booking_lots", { filter: { fileName } }))
    .filter(
      (l) =>
        l.status !== "cancelled" &&
        // O tipo está no próprio nome do arquivo (e no book vai traduzido).
        same(l.storeNumber, book.store),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const lot of lots) {
    const items = await store.list("booking_items", {
      filter: { lotId: lot.id },
    });
    if (items.length >= lot.itemCount) return lot;
    if (lot.status === "draft" && !items.some((i) => i.workedAt)) {
      await store.update("booking_lots", lot.id, {
        status: "cancelled",
        note: "Importação cortada no meio pela carga de vários books; importado de novo.",
      });
      await audit(
        user,
        "booking_batch.partial_lot",
        "booking_lot",
        lot.id,
        `Book nº ${lot.number} cancelado: a importação caiu no meio (${items.length} de ${lot.itemCount} itens); a carga importa de novo`,
      );
    }
  }
  return null;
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

/*
 * A carga roda no servidor (dono, 05/12/2026): "Começar a carga" só marca a
 * carga como em andamento; quem importa é o agendador (pg_cron a cada 30 s,
 * `/api/jobs/booking-batch`) e, para não esperar o primeiro toque, a própria
 * ação logo depois de responder (`after`). A tela pode ser fechada e o
 * computador desligado. Uma rodada de cada vez: a trava em `settings`
 * (`bookingBatch.runner`) com a marca relida, como a fila do Sankhya.
 */

const RUNNER_KEY = "bookingBatch.runner";
/** Tempo de uma rodada: o último book começa antes disto (limite de 300 s). */
const RUN_BUDGET_MS = 150_000;
/** A trava vence sozinha se a rodada cair (renovada a cada book). */
const RUNNER_LOCK_MS = 6 * 60 * 1000;

interface RunnerState {
  lockUntil: string | null;
  lockToken: string | null;
}

async function readRunner(): Promise<RunnerState> {
  const [row] = await getStore().list("settings", {
    filter: { key: RUNNER_KEY },
    limit: 1,
  });
  return {
    lockUntil: null,
    lockToken: null,
    ...((row?.value as RunnerState | undefined) ?? {}),
  };
}

const writeRunner = (state: RunnerState) => setRawSetting(RUNNER_KEY, state);

/** Quem importa: quem criou a carga, se continua da Wellmix com a tela Booking. */
async function batchRunnerUser(batch: BookingBatch): Promise<User | null> {
  const user = await getStore().get("users", batch.createdByUserId);
  if (!user?.active) return null;
  try {
    assertBatchUser(user);
    return user;
  } catch {
    return null;
  }
}

export type BatchTick =
  { ran: false; reason: "idle" | "busy" } | { ran: true; books: number };

/** Uma rodada do servidor: importa books das cargas em andamento até o tempo. */
export async function runBookingBatchTick({
  budgetMs = RUN_BUDGET_MS,
  settleMs = 1_500,
}: { budgetMs?: number; settleMs?: number } = {}): Promise<BatchTick> {
  const store = getStore();
  const running = () =>
    store
      .list("booking_batches", { filter: { status: "running" } })
      .then((rows) =>
        rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      );
  if (!(await running()).length) return { ran: false, reason: "idle" };
  const state = await readRunner();
  if (state.lockUntil && Date.parse(state.lockUntil) > Date.now())
    return { ran: false, reason: "busy" };
  // Duas chamadas no mesmo instante: cada uma grava a sua marca, espera e
  // relê; só segue a que encontrar a sua.
  const token = randomBytes(8).toString("hex");
  const lock = () =>
    writeRunner({
      lockUntil: new Date(Date.now() + RUNNER_LOCK_MS).toISOString(),
      lockToken: token,
    });
  await lock();
  if (settleMs > 0) await new Promise((r) => setTimeout(r, settleMs));
  if ((await readRunner()).lockToken !== token)
    return { ran: false, reason: "busy" };
  const start = Date.now();
  let books = 0;
  try {
    for (const batch of await running()) {
      const user = await batchRunnerUser(batch);
      if (!user) {
        await store.update("booking_batches", batch.id, {
          status: "cancelled",
          finishedAt: new Date().toISOString(),
        });
        continue;
      }
      for (;;) {
        if (Date.now() - start > budgetMs) return { ran: true, books };
        const next = await runNextBatchBook(user, batch.id);
        books += 1;
        // Concluída (o passo sem book a fazer fecha a carga) ou parada.
        if (next.status !== "running") break;
        if (nextBatchBook(next.books) < 0) {
          // Nada na fila: fecha a carga (se nenhum book ainda importa).
          await runNextBatchBook(user, batch.id);
          break;
        }
        await lock();
      }
    }
    return { ran: true, books };
  } finally {
    if ((await readRunner()).lockToken === token)
      await writeRunner({ lockUntil: null, lockToken: null });
  }
}

/** "Começar a carga": marca em andamento e já dá a primeira rodada. */
export async function startBookingBatch(
  user: User,
  batchId: string,
): Promise<BookingBatch> {
  const batch = await getBatch(user, batchId);
  if (batch.status === "cancelled" || batch.status === "done") return batch;
  const now = new Date().toISOString();
  const out =
    batch.status === "running"
      ? batch
      : await getStore().update("booking_batches", batch.id, {
          status: "running",
          startedAt: batch.startedAt ?? now,
          finishedAt: null,
        });
  if (batch.status !== "running")
    await audit(
      user,
      "booking_batch.start",
      "booking_batch",
      batch.id,
      "Carga de vários books começou (no servidor)",
    );
  kickBookingBatch();
  return out;
}

/** Roda uma rodada logo depois da resposta (sem esperar o agendador). */
export function kickBookingBatch() {
  try {
    after(async () => {
      try {
        await runBookingBatchTick();
      } catch (error) {
        console.error("[booking-batch]", error);
      }
    });
  } catch {
    // Fora de um pedido (testes): o agendador cuida.
  }
}
