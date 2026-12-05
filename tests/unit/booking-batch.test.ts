import { describe, expect, it } from "vitest";
import {
  DEFAULT_BATCH_RULES,
  batchProgress,
  nextBatchBook,
  parseBatchFileName,
  planBatchBooks,
  type BookingBatchBook,
} from "@/lib/booking-batch";
import { driveFolderId, parseFolderHtml } from "@/lib/services/drive-folder";

const rules = { ...DEFAULT_BATCH_RULES, exwValue: 6500 };
const files = (names: string[]) =>
  names.map((name, i) => ({ ref: `drive:id${i}`, name }));

describe("nome do arquivo pelo molde", () => {
  it("lê cidade, dia, loja, tipo e a parte", () => {
    expect(
      parseBatchFileName("YIWU_1017_D3-7993_Glass Cup_part7.xls", rules),
    ).toEqual({
      city: "YIWU",
      day: "1017",
      store: "D3-7993",
      itemType: "Glass Cup",
      part: 7,
    });
    expect(
      parseBatchFileName("YIWU_1011_C3-7683_MIRROR_part 1.xlsx", rules),
    ).toMatchObject({ store: "C3-7683", itemType: "MIRROR", part: 1 });
  });

  it("sem a data, o arquivo ainda vale; o tipo fica com o resto do nome", () => {
    expect(
      parseBatchFileName("YIWU_B3-6604_ceramic cup.xls", rules),
    ).toMatchObject({ day: null, store: "B3-6604", itemType: "ceramic cup" });
    expect(
      parseBatchFileName("YIWU_1012_C3-7209_wooden_toys.xls", rules),
    ).toMatchObject({ store: "C3-7209", itemType: "wooden_toys" });
    expect(parseBatchFileName("tabela.xlsx", rules)).toBeNull();
  });

  it("sem juntar as partes, a parte fica no tipo", () => {
    expect(
      parseBatchFileName("YIWU_1021_G1-12522_bag_part4.xls", {
        ...rules,
        joinParts: false,
      }),
    ).toMatchObject({ itemType: "bag_part4", part: null });
  });
});

describe("plano da carga", () => {
  const names = [
    "YIWU_1016_D3-7993_Glass items_part 2.xlsx",
    "YIWU_1016_D3-7993_Glass items_part 1.xls",
    "YIWU_1017_D3-7993_Glass Cup_part6.xls",
    "YIWU_1016_D3-7993_Glass plate_part1.xls",
    "YIWU_1021_G1-12522_bag_part1.xls",
    "YIWU_1021_G1-12522_bag_part2.xls",
    "YIWU_B3-6604_ceramic cup.xls",
    "leia-me.pdf",
    "sem-molde.xlsx",
  ];

  it("mesma loja, mesmo dia e mesmo tipo formam um book, nas partes em ordem", () => {
    const { books, ignored } = planBatchBooks(files(names), rules);
    expect(
      books.map((b) => [b.store, b.day, b.itemType, b.files.length]),
    ).toEqual([
      ["D3-7993", "1016", "Glass items", 2],
      ["D3-7993", "1016", "Glass plate", 1],
      ["D3-7993", "1017", "Glass Cup", 1],
      ["G1-12522", "1021", "bag", 2],
      ["B3-6604", null, "ceramic cup", 1],
    ]);
    expect(books[0].files.map((f) => f.name)).toEqual([
      "YIWU_1016_D3-7993_Glass items_part 1.xls",
      "YIWU_1016_D3-7993_Glass items_part 2.xlsx",
    ]);
    expect(ignored).toEqual([
      { name: "leia-me.pdf", reason: "not_sheet" },
      { name: "sem-molde.xlsx", reason: "name_pattern" },
    ]);
  });

  it("sem o dia na regra, os dias da mesma loja e tipo se juntam", () => {
    const { books } = planBatchBooks(
      files([
        "YIWU_1016_D3-7993_Glass Cup_part1.xls",
        "YIWU_1017_D3-7993_glass cup_part2.xls",
      ]),
      { ...rules, groupByDay: false },
    );
    expect(books).toHaveLength(1);
    expect(books[0].files).toHaveLength(2);
  });

  it("nada em comum escolhido: cada planilha é um book", () => {
    const { books } = planBatchBooks(files(names.slice(0, 2)), {
      ...rules,
      groupByStore: false,
      groupByDay: false,
      groupByType: false,
    });
    expect(books).toHaveLength(2);
  });

  it("o próximo book: pendente ou parado no meio há mais de 10 minutos", () => {
    const base = planBatchBooks(files(names.slice(4, 6)), rules).books[0];
    const now = Date.parse("2026-12-05T12:00:00Z");
    const book = (p: Partial<BookingBatchBook>) => ({ ...base, ...p });
    expect(
      nextBatchBook(
        [
          book({ status: "done" }),
          book({ status: "running", startedAt: "2026-12-05T11:55:00Z" }),
          book({ status: "pending" }),
        ],
        now,
      ),
    ).toBe(2);
    expect(
      nextBatchBook(
        [book({ status: "running", startedAt: "2026-12-05T11:40:00Z" })],
        now,
      ),
    ).toBe(0);
    expect(
      batchProgress([
        book({ status: "done", items: 12 }),
        book({ status: "error" }),
      ]),
    ).toMatchObject({ total: 2, done: 1, error: 1, items: 12 });
  });
});

describe("pasta do Drive", () => {
  it("acha o id da pasta pelo link", () => {
    expect(
      driveFolderId(
        "https://drive.google.com/drive/folders/1HFkEBg8U2rK8Bz9qwex_HmFdwdGmBpOF?usp=sharing",
      ),
    ).toBe("1HFkEBg8U2rK8Bz9qwex_HmFdwdGmBpOF");
    expect(
      driveFolderId("https://docs.google.com/spreadsheets/d/abc"),
    ).toBeNull();
  });

  it("lê arquivos, planilhas do Google e subpastas da visão embutida", () => {
    const entry = (href: string, title: string) =>
      `<div class="flip-entry" id="entry-x"><div class="flip-entry-info"><a href="${href}" target="_blank"><div class="flip-entry-title">${title}</div></a></div></div>`;
    const html = `<div class="flip-entries">${entry(
      "https://drive.google.com/file/d/1abcdefghijk/view?usp=drive_web",
      "YIWU_1016_G1-11531_BAG &amp; CASE.xls",
    )}${entry(
      "https://docs.google.com/spreadsheets/d/1sheetidxyz/edit?usp=drive_web",
      "Book Google",
    )}${entry("https://drive.google.com/drive/folders/1folderidxyz", "Dia 2")}</div>`;
    expect(parseFolderHtml(html)).toEqual([
      {
        kind: "file",
        id: "1abcdefghijk",
        name: "YIWU_1016_G1-11531_BAG & CASE.xls",
      },
      { kind: "gsheet", id: "1sheetidxyz", name: "Book Google" },
      { kind: "folder", id: "1folderidxyz", name: "Dia 2" },
    ]);
  });
});
