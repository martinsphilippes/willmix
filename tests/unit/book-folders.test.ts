import { describe, expect, it } from "vitest";
import {
  ALL_BOOKS_FOLDER,
  bookFolders,
  booksInFolder,
  NO_SUPPLIER_FOLDER,
  type BookingLotRow,
} from "@/lib/booking-lots";

/* Os books em pastas por Supplier, como num drive (dono, 30/12/2026). */
const row = (over: Partial<BookingLotRow>) =>
  ({
    id: "1",
    supplier: "",
    status: "closed",
    itemCount: 1,
    createdAt: "2026-12-01T00:00:00.000Z",
    createdText: "01/12/2026",
    ...over,
  }) as BookingLotRow;

const rows = [
  row({ id: "1", supplier: "Ningbo Home", itemCount: 10, status: "draft" }),
  row({
    id: "2",
    supplier: "NINGBO  HOME ",
    itemCount: 5,
    createdAt: "2026-12-20T00:00:00.000Z",
    createdText: "20/12/2026",
  }),
  row({ id: "3", supplier: "" }),
  row({ id: "4", supplier: "Alfa" }),
];

describe("pastas da lista de books", () => {
  it("uma pasta por Supplier, em ordem, com os sem Supplier no fim", () => {
    const folders = bookFolders(rows);
    expect(folders.map((f) => f.key)).toEqual([
      "alfa",
      "ningbo home",
      NO_SUPPLIER_FOLDER,
    ]);
    expect(folders[1]).toMatchObject({
      books: 2,
      items: 15,
      drafts: 1,
      lastText: "20/12/2026",
    });
  });

  it("a pasta aberta traz só os books dela; 'all', todos", () => {
    const ids = (folder: string) =>
      booksInFolder(rows, folder).map((r) => r.id);
    expect(ids("ningbo home")).toEqual(["1", "2"]);
    expect(ids(NO_SUPPLIER_FOLDER)).toEqual(["3"]);
    expect(ids(ALL_BOOKS_FOLDER)).toHaveLength(4);
  });
});
