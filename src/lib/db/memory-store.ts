import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  unlinkSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { BaseRow, TableName, Tables } from "./schema";
import { clampRange, type ByteRange } from "@/lib/http-range";
import { isLoadRow } from "@/lib/sankhya-origin";
import { TABLES } from "./schema";
import {
  hidesHeld,
  isHeld,
  matchesSearch,
  pickColumns,
  rowMatcher,
  sortRows,
  type ListOptions,
  type NewRow,
  type Patch,
  type Store,
  type StoredFile,
} from "./store";

type Db = { [K in TableName]: Tables[K][] };

function emptyDb(): Db {
  const db = {} as Db;
  for (const name of Object.keys(TABLES) as TableName[]) {
    (db as Record<string, unknown[]>)[name] = [];
  }
  return db;
}

/**
 * Armazenamento em memória com persistência em JSON.
 * Um único arquivo por ambiente (.data/db.json) e arquivos binários em .data/files.
 * Adequado para desenvolvimento, demonstração e testes. Não usar em produção.
 */
export class MemoryStore implements Store {
  readonly mode = "memory" as const;
  private db: Db;
  private readonly dbPath: string;
  private readonly filesDir: string;

  constructor(
    private readonly dir: string,
    private readonly persist = true,
  ) {
    this.dbPath = join(dir, "db.json");
    this.filesDir = join(dir, "files");
    if (persist) {
      mkdirSync(this.filesDir, { recursive: true });
    }
    this.db = this.load();
  }

  private load(): Db {
    if (this.persist && existsSync(this.dbPath)) {
      try {
        const parsed = JSON.parse(
          readFileSync(this.dbPath, "utf8"),
        ) as Partial<Db>;
        return { ...emptyDb(), ...parsed };
      } catch {
        return emptyDb();
      }
    }
    return emptyDb();
  }

  private save() {
    if (!this.persist) return;
    writeFileSync(this.dbPath, JSON.stringify(this.db));
  }

  reset() {
    this.db = emptyDb();
    this.save();
  }

  /** Como no Supabase: recorta as colunas antes de copiar a linha. */
  async listColumns<K extends TableName, C extends keyof Tables[K] & string>(
    table: K,
    columns: readonly C[],
    options: ListOptions<Tables[K]> = {},
  ) {
    const match = rowMatcher(options.filter);
    const hide = hidesHeld(table, options);
    const rows = this.db[table].filter(
      (row) =>
        match(row) &&
        matchesSearch(row, options.search) &&
        !(hide && isHeld(row)) &&
        !(options.withoutSankhyaLoad && isLoadRow(table, row)),
    );
    const sorted = sortRows(
      rows,
      options.orderBy ?? "createdAt",
      options.direction ?? "asc",
    );
    return (options.limit ? sorted.slice(0, options.limit) : sorted).map(
      (row) => clone(pickColumns(row, columns)),
    );
  }

  async list<K extends TableName>(
    table: K,
    options: ListOptions<Tables[K]> = {},
  ) {
    const match = rowMatcher(options.filter);
    const hide = hidesHeld(table, options);
    const rows = this.db[table].filter(
      (row) =>
        match(row) &&
        matchesSearch(row, options.search) &&
        !(hide && isHeld(row)) &&
        !(options.withoutSankhyaLoad && isLoadRow(table, row)),
    );
    const sorted = sortRows(
      rows,
      options.orderBy ?? "createdAt",
      options.direction ?? "asc",
    );
    return (options.limit ? sorted.slice(0, options.limit) : sorted).map(clone);
  }

  async get<K extends TableName>(table: K, id: string) {
    const row = this.db[table].find((r) => r.id === id);
    return row ? clone(row) : null;
  }

  async create<K extends TableName>(table: K, data: NewRow<Tables[K]>) {
    const now = new Date().toISOString();
    const row = {
      ...data,
      id: data.id ?? randomUUID(),
      createdAt: now,
      updatedAt: now,
    } as Tables[K];
    // Como no banco: id escolhido que já existe é recusado.
    if (data.id && this.db[table].some((r) => r.id === data.id))
      throw new Error(`Id duplicado em ${table}: ${data.id}`);
    for (const idx of TABLES[table].indexes ?? []) {
      if (idx.type !== "unique") continue;
      const applies = partialIndex(idx.where);
      const candidate = row as unknown as Record<string, unknown>;
      if (!applies(candidate)) continue;
      const clash = (
        this.db[table] as unknown as Record<string, unknown>[]
      ).find(
        (r) => applies(r) && idx.columns.every((c) => r[c] === candidate[c]),
      );
      if (clash)
        throw new Error(`Valor duplicado em ${table}.${idx.columns.join("+")}`);
    }
    this.db[table].push(row);
    this.save();
    return clone(row);
  }

  async update<K extends TableName>(
    table: K,
    id: string,
    patch: Patch<Tables[K]>,
  ) {
    const index = this.db[table].findIndex((r) => r.id === id);
    if (index < 0) throw new Error(`${table}/${id} não encontrado`);
    const updated = {
      ...this.db[table][index],
      ...patch,
      updatedAt: new Date().toISOString(),
    } as Tables[K];
    this.db[table][index] = updated;
    this.save();
    return clone(updated);
  }

  async upsertMany<K extends TableName>(
    table: K,
    rows: Array<NewRow<Tables[K]> & { id: string }>,
  ) {
    const now = new Date().toISOString();
    const list = this.db[table] as BaseRow[];
    const at = new Map(list.map((r, i) => [r.id, i]));
    for (const data of rows) {
      const i = at.get(data.id);
      if (i === undefined) {
        at.set(data.id, list.length);
        list.push({ ...data, createdAt: now, updatedAt: now } as BaseRow);
      } else list[i] = { ...list[i], ...data, updatedAt: now } as BaseRow;
    }
    this.save();
  }

  async remove<K extends TableName>(table: K, id: string) {
    (this.db[table] as BaseRow[]) = (this.db[table] as BaseRow[]).filter(
      (r) => r.id !== id,
    ) as Tables[K][];
    this.save();
  }

  async removeTestRows(table: TableName, columns: string[]) {
    const isTest = (r: BaseRow) =>
      columns.some((c) => {
        const v = (r as unknown as Record<string, unknown>)[c];
        return typeof v === "string" && v.startsWith("tst-");
      });
    const list = this.db[table] as BaseRow[];
    const gone = list.filter(isTest) as unknown as Record<string, unknown>[];
    (this.db[table] as BaseRow[]) = list.filter((r) => !isTest(r));
    if (gone.length) this.save();
    return table === "documents"
      ? gone
          .flatMap((r) => [r.storageKey, r.thumbKey])
          .filter((k): k is string => typeof k === "string" && !!k)
      : [];
  }

  async upsertRaw<K extends TableName>(
    table: K,
    rows: Record<string, unknown>[],
  ) {
    const ids = new Set(rows.map((r) => r.id));
    (this.db[table] as BaseRow[]) = [
      ...(this.db[table] as BaseRow[]).filter((r) => !ids.has(r.id)),
      ...(clone(rows) as unknown as BaseRow[]),
    ];
    this.save();
  }

  async putFileAt(key: string, bytes: Uint8Array, mime: string) {
    if (!this.persist) {
      this.memFiles.set(key, { bytes, name: key, mime });
      return;
    }
    writeFileSync(join(this.filesDir, key), bytes);
    writeFileSync(
      join(this.filesDir, `${key}.json`),
      JSON.stringify({ name: key, mime }),
    );
  }

  async putFile(
    bytes: Uint8Array,
    name: string,
    mime: string,
  ): Promise<StoredFile> {
    const key = randomUUID();
    if (this.persist) {
      writeFileSync(join(this.filesDir, key), bytes);
      writeFileSync(
        join(this.filesDir, `${key}.json`),
        JSON.stringify({ name, mime }),
      );
    } else {
      this.memFiles.set(key, { bytes, name, mime });
    }
    return { key, name, mime, size: bytes.byteLength };
  }

  private memFiles = new Map<
    string,
    { bytes: Uint8Array; name: string; mime: string }
  >();

  async getFile(key: string) {
    if (!/^[a-f0-9-]{36}$/.test(key)) return null;
    if (!this.persist) return this.memFiles.get(key) ?? null;
    const path = join(this.filesDir, key);
    if (!existsSync(path)) return null;
    const meta = JSON.parse(readFileSync(`${path}.json`, "utf8")) as {
      name: string;
      mime: string;
    };
    return { bytes: new Uint8Array(readFileSync(path)), ...meta };
  }

  async statFile(key: string): Promise<StoredFile | null> {
    if (!/^[a-f0-9-]{36}$/.test(key)) return null;
    if (!this.persist) {
      const f = this.memFiles.get(key);
      return f
        ? { key, name: f.name, mime: f.mime, size: f.bytes.byteLength }
        : null;
    }
    const path = join(this.filesDir, key);
    if (!existsSync(path)) return null;
    const meta = JSON.parse(readFileSync(`${path}.json`, "utf8")) as {
      name: string;
      mime: string;
    };
    return { key, ...meta, size: statSync(path).size };
  }

  async streamFile(key: string, range?: ByteRange | null) {
    const meta = await this.statFile(key);
    if (!meta) return null;
    const file = await this.getFile(key);
    if (!file) return null;
    const served = clampRange(range, file.bytes.byteLength);
    const bytes = served
      ? file.bytes.subarray(served.start, served.end + 1)
      : file.bytes;
    return {
      body: new Blob([bytes as BlobPart]).stream(),
      name: meta.name,
      mime: meta.mime,
      size: meta.size,
      range: served,
    };
  }

  async removeFile(key: string) {
    if (!/^[a-f0-9-]{36}$/.test(key)) return;
    if (!this.persist) {
      this.memFiles.delete(key);
      return;
    }
    // Caminhos montados direto em cada chamada: com um laço sobre a lista, o
    // Turbopack não sabe quais arquivos são tocados e rastreia o projeto
    // inteiro no build da Vercel ("Dynamic filesystem access").
    const file = join(this.filesDir, key);
    if (existsSync(file)) unlinkSync(file);
    const meta = join(this.filesDir, `${key}.json`);
    if (existsSync(meta)) unlinkSync(meta);
  }

  async nextNumber(key: string) {
    const existing = this.db.counters.find((c) => c.key === key);
    if (existing) {
      existing.value += 1;
      existing.updatedAt = new Date().toISOString();
      this.save();
      return existing.value;
    }
    await this.create("counters", { key, value: 1 });
    return 1;
  }
}

/** A condição de um índice parcial: só `"coluna" is [not] null`. */
function partialIndex(where: string | undefined) {
  const m = where?.match(/^"(\w+)" is (not )?null$/);
  if (where && !m) throw new Error(`Índice parcial desconhecido: ${where}`);
  return (row: Record<string, unknown>) =>
    !m || ((row[m[1]] ?? null) !== null) === !!m[2];
}

function clone<T>(value: T): T {
  return structuredClone(value);
}
