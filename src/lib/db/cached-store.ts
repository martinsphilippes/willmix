import { cache } from "@/lib/request-cache";
import { TABLES, type TableName, type Tables } from "./schema";
import type { Filter, ListOptions, NewRow, Patch, Store } from "./store";
import { pickColumns, projectJson } from "./store";
import type { ByteRange } from "@/lib/http-range";
import { noteWrite, removalNeedsRow } from "./summary-dirty";
import { hidesSankhyaLoad, isLoadRow } from "@/lib/sankhya-origin";
import { isSharedTestFile } from "@/lib/test-seed/files";
import { isTestId } from "@/lib/test-seed/ids";
import {
  checkChange,
  checkMany,
  checkWhere,
  hidesTestLogins,
  markNew,
  testScopeColumns,
  visibleTests,
} from "./test-scope";

/**
 * Pedidos do Sankhya fora do portal (dono, 15/12/2026): as linhas da carga
 * saem das leituras aqui (listas, contagens e por id), para todas as telas,
 * ações e jobs de uma vez (src/lib/sankhya-origin.ts). A opção não vai ao
 * banco.
 */
function withoutLoad<K extends TableName, R extends object>(
  table: K,
  options: ListOptions<Tables[K]>,
  load: (options: ListOptions<Tables[K]>) => Promise<R[]>,
): Promise<R[]> {
  const { includeSankhyaLoad, ...rest } = options;
  if (!hidesSankhyaLoad(table, options)) return load(rest);
  void includeSankhyaLoad;
  return load(rest).then((rows) => rows.filter((r) => !isLoadRow(table, r)));
}

/**
 * Leituras memorizadas por requisição. Uma página chama o mesmo `get`/`list`
 * várias vezes (layout, página, serviços); cada chamada ao banco custa uma
 * ida e volta. Aqui a mesma leitura vira uma chamada só por requisição.
 *
 * - Escopo: uma página, ou um endereço dentro de `withRequestCache`
 *   (src/lib/request-cache.ts); fora deles (ações, rotinas, testes, scripts)
 *   não memoriza e tudo passa direto.
 * - Qualquer escrita limpa o que foi memorizado, para a página não ler dado velho.
 * - Cada chamada recebe uma cópia, para ninguém alterar o resultado de outra.
 * - DB_TRACE=1 registra cada ida ao banco com o tempo (diagnóstico).
 */
const requestReads = cache(() => new Map<string, Promise<unknown>>());

/*
 * Visão por perfil do administrador (docs/PROFILE_VIEW.md) e carga de teste
 * (docs/CARGA_TESTE.md): numa ação com a visão ligada só passa a gravação em
 * artefato de teste; no real, a visão continua só consulta. As regras estão
 * em test-scope.ts.
 */
export { ProfileViewReadonlyError, TestMixError } from "./test-scope";

/*
 * Texto no idioma de quem escreveu (dono, 21/12/2026; docs/TRANSLATION.md):
 * o que uma pessoa grava ganha a marca do idioma dela, para não ser traduzido
 * para ele. Depois da resposta e sem falhar a gravação.
 */
function ownLanguage(base: Store, table: TableName, data: unknown) {
  void import("@/lib/services/own-language")
    .then((m) => m.noteOwnLanguageWrite(base, table, data))
    .catch(() => {
      // Sem a marca: a tradução segue como antes.
    });
}

const trace = process.env.DB_TRACE === "1";
/**
 * Leitura lenta: registrada sempre (sem o DB_TRACE), para achar nas
 * publicações as telas que pesam (desempenho, 05/12/2026). DB_SLOW_MS muda o
 * limite; 0 desliga.
 */
const slowMs = Number(process.env.DB_SLOW_MS ?? 800);

function timed<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!trace && !(slowMs > 0)) return load();
  const started = performance.now();
  return load().then((value) => {
    const ms = performance.now() - started;
    if (trace || ms >= slowMs) {
      const rows = Array.isArray(value) ? ` rows=${value.length}` : "";
      console.info(
        `[db]${ms >= slowMs ? " slow" : ""} ${key.slice(0, 160)} ${ms.toFixed(0)}ms${rows}`,
      );
    }
    return value;
  });
}
/** DB_CACHE=0 desliga a memorização (comparação e emergência). */
const enabled = process.env.DB_CACHE !== "0";

export class CachedStore implements Store {
  constructor(private readonly base: Store) {}

  get createSignedUpload() {
    return this.base.createSignedUpload?.bind(this.base);
  }

  get mode() {
    return this.base.mode;
  }

  private read<T>(key: string, load: () => Promise<T>): Promise<T> {
    if (!enabled) return timed(key, load);
    const reads = requestReads();
    let pending = reads.get(key) as Promise<T> | undefined;
    if (!pending) {
      pending = timed(key, load);
      // Falha não fica memorizada: a próxima leitura tenta de novo.
      pending.catch(() => reads.delete(key));
      reads.set(key, pending);
    }
    return pending.then((value) => structuredClone(value));
  }

  /** A leitura só com os testes que a requisição pode ver (test-scope.ts). */
  private withTests<K extends TableName, R extends object>(
    table: K,
    asked: ListOptions<Tables[K]>,
    load: (options: ListOptions<Tables[K]>) => Promise<R[]>,
  ) {
    return async (options: ListOptions<Tables[K]>): Promise<R[]> => {
      const { includeTestLogins, ...rest } = options;
      void includeTestLogins;
      const rows = await visibleTests(this.base, table, await load(rest));
      return hidesTestLogins(table, asked as never)
        ? rows.filter((r) => !isTestId((r as { id?: unknown }).id))
        : rows;
    };
  }

  private written() {
    requestReads().clear();
  }

  list<K extends TableName>(table: K, options: ListOptions<Tables[K]> = {}) {
    return this.read(`list:${table}:${JSON.stringify(options)}`, () =>
      withoutLoad(table, options, (o) =>
        this.withTests(table, options, (rest) => this.base.list(table, rest))(
          o,
        ),
      ),
    );
  }

  /** Colunas escolhidas (Supabase); nos outros stores, a linha recortada. */
  listColumns<K extends TableName, C extends keyof Tables[K] & string>(
    table: K,
    columns: readonly C[],
    options: ListOptions<Tables[K]> = {},
  ) {
    return this.read(
      `cols:${table}:${columns.join(",")}:${JSON.stringify(options)}`,
      () => {
        const hides = hidesSankhyaLoad(table, options);
        // A regra precisa do id e do pedido de cada linha.
        const extra = [
          ...(hides ? ["orderId", "containerId"] : []),
          ...testScopeColumns(table),
        ].filter(
          (c, i, all) =>
            all.indexOf(c) === i &&
            !(columns as readonly string[]).includes(c) &&
            c in (TABLES[table].columns as object),
        ) as C[];
        const wide = [...columns, ...extra];
        return withoutLoad(table, options, (asked) =>
          this.withTests(table, options, async (o) =>
            this.base.listColumns
              ? this.base.listColumns(table, wide, o)
              : (await this.base.list(table, o)).map((r) =>
                  projectJson(pickColumns(r, wide), o.jsonKeys as never),
                ),
          )(asked),
        ).then((rows) =>
          extra.length
            ? rows.map((r) => {
                const out = { ...(r as Record<string, unknown>) };
                for (const c of extra) delete out[c];
                return out as typeof r;
              })
            : rows,
        );
      },
    );
  }

  get<K extends TableName>(table: K, id: string) {
    return this.read(`get:${table}:${id}`, async () => {
      const row = await this.base.get(table, id);
      if (!row) return null;
      if (hidesSankhyaLoad(table) && isLoadRow(table, row)) return null;
      return (await visibleTests(this.base, table, [row]))[0] ?? null;
    });
  }

  async create<K extends TableName>(table: K, data: NewRow<Tables[K]>) {
    const marked = await markNew(this.base, table, data);
    this.written();
    try {
      const row = await this.base.create(table, marked);
      // Resumo do pedido (docs/RESUMOS.md): o pedido desta gravação é recalculado.
      noteWrite(table, row.id, row);
      ownLanguage(this.base, table, data);
      return row;
    } finally {
      this.written();
    }
  }

  async update<K extends TableName>(
    table: K,
    id: string,
    patch: Patch<Tables[K]>,
  ) {
    await checkChange(this.base, table, id, patch);
    this.written();
    try {
      const row = await this.base.update(table, id, patch);
      noteWrite(table, id, row, patch);
      ownLanguage(this.base, table, patch);
      return row;
    } finally {
      this.written();
    }
  }

  get upsertMany() {
    const base = this.base.upsertMany?.bind(this.base);
    if (!base) return undefined;
    return async <K extends TableName>(
      table: K,
      rows: Array<NewRow<Tables[K]> & { id: string }>,
    ) => {
      await checkMany(this.base, table, rows);
      this.written();
      try {
        await base(table, rows);
        ownLanguage(this.base, table, rows);
      } finally {
        this.written();
      }
    };
  }

  /**
   * Gravação em lote por filtro (store.ts). Sem ela no banco, lista e grava
   * uma a uma. Não marca resumos: quem usa reconstrói depois.
   */
  async updateWhere<K extends TableName>(
    table: K,
    filter: Filter<Tables[K]>,
    patch: Patch<Tables[K]>,
  ) {
    await checkWhere(filter);
    this.written();
    try {
      if (this.base.updateWhere)
        return await this.base.updateWhere(table, filter, patch);
      const rows = await this.base.list(table, { filter });
      for (const row of rows) await this.base.update(table, row.id, patch);
    } finally {
      this.written();
    }
  }

  count<K extends TableName>(table: K, filter: Filter<Tables[K]>) {
    // Tabela com linhas da carga: conta só as que a lista mostra.
    if (hidesSankhyaLoad(table))
      return this.list(table, { filter }).then((rows) => rows.length);
    return this.read(`count:${table}:${JSON.stringify(filter)}`, async () =>
      this.base.count
        ? this.base.count(table, filter)
        : (await this.base.list(table, { filter })).length,
    );
  }

  async remove<K extends TableName>(table: K, id: string) {
    await checkChange(this.base, table, id);
    this.written();
    try {
      // Linha lida antes de apagar: o pedido dela também é recalculado.
      const before = removalNeedsRow(table)
        ? await this.base.get(table, id).catch(() => null)
        : null;
      await this.base.remove(table, id);
      noteWrite(table, id, before);
    } finally {
      this.written();
    }
  }

  async putFile(bytes: Uint8Array, name: string, mime: string) {
    // Só guarda o arquivo: quem confere é a gravação da linha que o usa.
    return this.base.putFile(bytes, name, mime);
  }

  getFile(key: string) {
    return this.base.getFile(key);
  }

  statFile(key: string) {
    return this.base.statFile(key);
  }

  streamFile(key: string, range?: ByteRange | null) {
    return this.base.streamFile(key, range);
  }

  /** O banco por baixo, só para a própria carga de teste. */
  get raw(): Store {
    return this.base;
  }

  async removeFile(key: string) {
    // Um arquivo só para muitos registros de teste: fica.
    if (isSharedTestFile(key)) return;
    return this.base.removeFile(key);
  }

  async nextNumber(key: string) {
    this.written();
    return this.base.nextNumber(key);
  }
}
