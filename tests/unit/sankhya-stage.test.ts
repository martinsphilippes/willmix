import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTempStore } from "./setup";

/**
 * As colunas que a view devolve: as das linhas simuladas mais as que o ensaio
 * exige do cabeçalho (o Sankhya manda o nome de todas, mesmo com valor nulo).
 */
const viewColumns = (rows: Array<Record<string, unknown>>) => [
  ...new Set([
    ...Object.keys(rows[0] ?? {}),
    "NUNOTA",
    "CODTIPOPER",
    "PEDIDO_PENDENTE",
    "STATUS_NOTA",
    "STATUS_SHIPPING",
    "STATUS_RECEBIMENTO",
    "ETD",
    "ETA",
  ]),
];

/*
 * Cópia bruta das views de pedido do Sankhya para análise (stage; dono,
 * 20/11/2026; docs/SANKHYA_PEDIDOS.md): páginas de 4.000 por NUNOTA e
 * SEQUENCIA, linhas como vêm, gravadas pela chave da origem (ler de novo não
 * duplica) e as ligações (TGFVAR) a partir dos cabeçalhos já copiados.
 */
withTempStore();

const PAGE = 4000;
const sankhya: {
  sql: string[];
  headers: Array<Record<string, unknown>>;
  items: Array<Record<string, unknown>>;
  links: Array<Record<string, unknown>>;
  /** Página acima disso estoura o tempo da chamada (view lenta). */
  slowAbove: number | null;
} = {
  sql: [],
  headers: [],
  items: [],
  links: [],
  slowAbove: null,
};

const afterCursor = (sql: string, rows: Array<Record<string, unknown>>) => {
  const m =
    /\(?(?:V\.)?NUNOTA > (\d+)(?: OR \((?:V\.)?NUNOTA = \d+ AND (?:V\.)?SEQUENCIA > (\d+)\)\))?/.exec(
      sql,
    );
  const n = Number(m?.[1] ?? 0);
  const s = Number(m?.[2] ?? -1);
  return rows
    .filter(
      (r) =>
        Number(r.NUNOTA) > n ||
        (m?.[2] != null && Number(r.NUNOTA) === n && Number(r.SEQUENCIA) > s),
    )
    .slice(0, Number(/TOP (\d+)/.exec(sql)?.[1] ?? PAGE));
};

const { SankhyaError } = await vi.importActual<
  typeof import("@/lib/integrations/sankhya-client")
>("@/lib/integrations/sankhya-client");

vi.mock("@/lib/integrations/sankhya-client", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/integrations/sankhya-client")
  >()),
  executeQuery: async (sql: string) => {
    sankhya.sql.push(sql);
    if (sql.includes("FROM TGFVAR")) {
      const list = /V\.NUNOTA IN \(([\d, -]+)\)/
        .exec(sql)![1]
        .split(",")
        .map(Number);
      const rows = sankhya.links.filter(
        (l) =>
          list.includes(Number(l.NUNOTA)) ||
          list.includes(Number(l.NUNOTAORIG)),
      );
      return { columns: viewColumns(rows), rows };
    }
    const top = Number(/TOP (\d+)/.exec(sql)?.[1] ?? 0);
    if (sankhya.slowAbove != null && top > sankhya.slowAbove)
      // Como o cliente lança: o código em `message`, o texto em `detail`.
      throw new SankhyaError(
        "sankhya_network",
        "The operation was aborted due to timeout",
      );
    const rows = sql.includes("VW_AD_PEDCOMPRA_ITEM_WELL")
      ? afterCursor(sql, sankhya.items)
      : afterCursor(sql, sankhya.headers);
    return { columns: viewColumns(rows), rows };
  },
}));

const { getStore } = await import("@/lib/db");
const { seedDemo } = await import("@/lib/seed");
const stage = await import("@/lib/integrations/sankhya-stage");
const { assertReadOnlySql } = await import("@/lib/integrations/sankhya-client");
type User = import("@/lib/db").User;

let admin: User;
beforeAll(async () => {
  const { users } = await seedDemo();
  admin = users.find((u) => u.email === "admin@wellmix.com")!;
});

describe("SQL das páginas", () => {
  it("páginas de 4.000 depois do último NUNOTA e SEQUENCIA, só leitura", () => {
    const items = stage.stagePageSql("purchaseItems", 1538808, 13);
    expect(items).toContain(
      "SELECT TOP 4000 * FROM sankhya.VW_AD_PEDCOMPRA_ITEM_WELL",
    );
    expect(items).toContain(
      "(NUNOTA > 1538808 OR (NUNOTA = 1538808 AND SEQUENCIA > 13))",
    );
    expect(items).toContain("ORDER BY NUNOTA, SEQUENCIA");
    // Cabeçalho: só as colunas usadas, sem as pesadas (técnico, 02/12/2026).
    const heads = stage.stagePageSql("purchaseHeaders", 0, 0);
    expect(heads).not.toContain("*");
    for (const c of ["ETD", "ETA", "STATUS_SHIPPING", "CODEMP"])
      expect(heads).toContain(c);
    for (const c of ["ETAPA_", "TRACK_ID", "QTD_TRACKS", "SOMA_"])
      expect(heads).not.toContain(c);
    // As colunas exigidas pela conferência estão todas no SELECT.
    expect(
      stage.missingStageColumns("purchaseHeaders", [
        ...stage.PURCHASE_HEADER_COLUMNS,
      ]),
    ).toEqual([]);
    expect(stage.stagePageSql("purchaseHeaders", 0, 0)).toContain(
      "WHERE NUNOTA > 0 ORDER BY NUNOTA",
    );
    // Ligações com a lista de números no IN, sem subconsulta.
    const links = stage.stageLinksSql([5, 3, 5]);
    expect(links).toContain("V.NUNOTA IN (5, 3) OR V.NUNOTAORIG IN (5, 3)");
    expect(links).not.toMatch(/IN \(SELECT/);
    for (const d of [
      "purchaseHeaders",
      "purchaseItems",
      "purchaseTracks",
    ] as const)
      expect(() =>
        assertReadOnlySql(stage.stagePageSql(d, 1, 1)),
      ).not.toThrow();
    expect(() => assertReadOnlySql(links)).not.toThrow();
  });

  it("TRACK_ID direto da TGFCAB, só nas TOPs de compra de importação", () => {
    const sql = stage.stagePageSql("purchaseTracks", 1300000, 0, 500);
    expect(sql).toContain(
      "TOP 500 C.NUNOTA, C.CODTIPOPER, C.AD_TRACKID AS TRACK_ID",
    );
    expect(sql).toContain(
      "FROM TGFCAB C WHERE C.CODTIPOPER IN (1002, 1003, 140, 1100",
    );
    expect(sql).toContain("C.NUNOTA > 1300000 ORDER BY C.NUNOTA");
    expect(
      stage.stageRowKey("purchaseTracks", { NUNOTA: 12, TRACK_ID: 9 } as never),
    ).toBe("12");
  });

  it("página cheia de ligações não corta um item no meio", () => {
    const rows = [
      ...Array.from({ length: PAGE - 2 }, (_, i) => ({
        NUNOTA: 1,
        SEQUENCIA: i + 1,
        NUNOTAORIG: 9,
        SEQUENCIAORIG: 1,
      })),
      { NUNOTA: 2, SEQUENCIA: 1, NUNOTAORIG: 7, SEQUENCIAORIG: 1 },
      { NUNOTA: 2, SEQUENCIA: 1, NUNOTAORIG: 8, SEQUENCIAORIG: 1 },
    ];
    const page = stage.cutPage("purchaseLinks", rows);
    expect(page.rows).toHaveLength(PAGE - 2);
    expect(page).toMatchObject({ nunota: 1, seq: PAGE - 2, done: false });
  });
});

describe("cópia", () => {
  it("cabeçalhos e itens em páginas, sem duplicar; ligações a partir dos cabeçalhos", async () => {
    sankhya.headers = Array.from({ length: 4500 }, (_, i) => ({
      NUNOTA: 1000 + i,
      CODTIPOPER: i % 2 ? 1101 : 1102,
      PEDIDO_PENDENTE: i === 4499 ? "S" : "N",
      NUMERO_IMPORTACAO: null,
      DESCRICAO_TOP: "  (IMP) PEDIDO DE COMPRA ",
    }));
    sankhya.items = Array.from({ length: 9 }, (_, i) => ({
      NUNOTA: 1000 + Math.floor(i / 3),
      SEQUENCIA: (i % 3) + 1,
      CODPROD: 50 + i,
      QTD_NEGOCIADA: 10,
    }));
    sankhya.links = [
      {
        NUNOTA: 1001,
        SEQUENCIA: 1,
        NUNOTAORIG: 1000,
        SEQUENCIAORIG: 1,
        QTDATENDIDA: 10,
        TOP_DESTINO: 1101,
        TOP_ORIGEM: 1100,
      },
      {
        NUNOTA: 1002,
        SEQUENCIA: 1,
        NUNOTAORIG: 1001,
        SEQUENCIAORIG: 1,
        QTDATENDIDA: 10,
        TOP_DESTINO: 1102,
        TOP_ORIGEM: 1101,
      },
    ];
    const store = getStore();

    const first = await stage.runStageLoad(admin, "purchaseHeaders", 0);
    expect(first).toMatchObject({ done: false, after: 1000 + PAGE - 1 });
    const end = await stage.runStageLoad(admin, "purchaseHeaders", 60_000);
    expect(end.done).toBe(true);
    let rows = await store.list("sankhya_stage_rows", {
      filter: { dataset: "purchaseHeaders" },
    });
    expect(rows).toHaveLength(4500);
    const last = rows.find((r) => r.nunota === 5499)!;
    // Como veio, sem os vazios e com o texto aparado.
    expect(last.row).toEqual({
      NUNOTA: 5499,
      CODTIPOPER: 1101,
      PEDIDO_PENDENTE: "S",
      DESCRICAO_TOP: "(IMP) PEDIDO DE COMPRA",
    });

    expect(
      (await stage.runStageLoad(admin, "purchaseItems", 60_000)).done,
    ).toBe(true);
    const items = await store.list("sankhya_stage_rows", {
      filter: { dataset: "purchaseItems" },
    });
    expect(items.map((r) => r.rowKey).sort()).toContain("1001:2");
    expect(items).toHaveLength(9);

    const links = await stage.runStageLoad(admin, "purchaseLinks", 60_000);
    expect(links.done).toBe(true);
    const linkRows = await store.list("sankhya_stage_rows", {
      filter: { dataset: "purchaseLinks" },
    });
    expect(linkRows.map((r) => r.rowKey).sort()).toEqual([
      "1001:1:1000:1",
      "1002:1:1001:1",
    ]);
    expect(linkRows[0].row).toMatchObject({ TOP_ORIGEM: expect.any(Number) });

    // Recomeçar e ler de novo: mesmas linhas, sem duplicar.
    const { resetFullLoad } =
      await import("@/lib/integrations/sankhya-full-load");
    await resetFullLoad("stagePurchaseHeaders");
    await stage.runStageLoad(admin, "purchaseHeaders", 60_000);
    rows = await store.list("sankhya_stage_rows", {
      filter: { dataset: "purchaseHeaders" },
    });
    expect(rows).toHaveLength(4500);
  });
});

describe("view lenta", () => {
  it("página que estoura o tempo cai pela metade e a cópia segue", async () => {
    const { resetFullLoad } =
      await import("@/lib/integrations/sankhya-full-load");
    await resetFullLoad("stagePurchaseHeaders");
    sankhya.headers = Array.from({ length: 1500 }, (_, i) => ({
      NUNOTA: 20000 + i,
      STATUS_RECEBIMENTO: "R",
    }));
    sankhya.slowAbove = 1000;
    const run = await stage.runStageLoad(admin, "purchaseHeaders", 60_000);
    expect(run).toMatchObject({ done: true, pageSize: 1000 });
    const rows = await getStore().list("sankhya_stage_rows", {
      filter: { dataset: "purchaseHeaders" },
    });
    expect(rows.filter((r) => r.nunota! >= 20000)).toHaveLength(1500);
    expect(
      sankhya.sql.some((q) => q.includes("SELECT TOP 1000 NUNOTA, NUMNOTA")),
    ).toBe(true);
    sankhya.slowAbove = null;
  });
});

describe("erros do Sankhya", () => {
  it("reconhece o estouro de tempo e a sessão ocupada pelo texto em detail", () => {
    expect(
      stage.isTimeout(
        new SankhyaError(
          "sankhya_network",
          "The operation was aborted due to timeout",
        ),
      ),
    ).toBe(true);
    expect(
      stage.isBusy(
        new SankhyaError(
          "sankhya_service",
          "O serviço foi cancelado por situação de concorrência. Essa mesma sessão HTTP fez a requisição duas vezes simultaneamente.",
          200,
        ),
      ),
    ).toBe(true);
    expect(
      stage.isTimeout(new SankhyaError("sankhya_service", "Erro de SQL")),
    ).toBe(false);
  });
});

describe("formato da view", () => {
  it("a cópia do cabeçalho exige as colunas que o ensaio lê", () => {
    // A view de 02/12/2026: sem ETD, ETA e STATUS_SHIPPING.
    const changed = [
      "NUNOTA",
      "CODTIPOPER",
      "PEDIDO_PENDENTE",
      "STATUS_NOTA",
      "STATUS_RECEBIMENTO",
      "TRACK_ID",
      "STATUS_LIBERACAO",
    ];
    expect(stage.missingStageColumns("purchaseHeaders", changed)).toEqual([
      "STATUS_SHIPPING",
      "ETD",
      "ETA",
    ]);
    expect(
      stage.missingStageColumns("purchaseHeaders", [
        ...changed,
        "etd",
        "Eta",
        "status_shipping",
      ]),
    ).toEqual([]);
  });

  it("sem a lista de colunas ou em cópia sem exigência, nada a conferir", () => {
    expect(stage.missingStageColumns("purchaseHeaders", [])).toEqual([]);
    expect(stage.missingStageColumns("purchaseItems", ["NUNOTA"])).toEqual([]);
  });
});
