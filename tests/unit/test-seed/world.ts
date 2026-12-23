import { xlsxBytes } from "../xlsx-fixture";
import {
  BUYER_PLACEHOLDER,
  TEST_CERT_FAMILY_CODE,
  TEST_CERT_LINE_ID,
  TEST_FAMILY_CODE,
  TEST_LINE_ID,
  TEST_PARTIES,
  testCatalogRows,
  testLoginId,
  TEST_AGENCY_MATES,
  testLoginRows,
  testPartyId,
  testPartyRows,
} from "@/lib/test-seed/base";
import { TEST_LABEL } from "@/lib/test-seed/ids";
import type { TableName, User } from "@/lib/db/schema";

/*
 * O mundo em que os cenários da carga de teste são montados
 * (docs/CARGA_TESTE.md): o banco em memória com as empresas, os logins e a
 * família de teste, e mais nada. Aqui os ids de base entram sem o prefixo
 * `tst-` (`WORLD`), para o portal tratar tudo como real enquanto monta; a
 * marca entra na hora de guardar o retrato (snapshot.ts).
 *
 * Importe depois de `withTempStore()`.
 */
export const WORLD = "wld-base00-";
export const inWorld = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value).replaceAll("tst-base00-", WORLD)) as T;

export const partyId = (key: string) => inWorld(testPartyId(key));
export const LINE = inWorld(TEST_LINE_ID);
export const CERT_LINE = inWorld(TEST_CERT_LINE_ID);

const store = async () => (await import("@/lib/db")).getStore();

export interface World {
  admin: User;
  /** Login de fora pela empresa (`trading`, `agency`…). */
  ext: Record<string, User>;
  /** Login da equipe pela função. */
  team: Record<string, User>;
}

export async function buildWorld(): Promise<World> {
  // Só na memória: montar tudo grava milhares de linhas.
  const { MemoryStore } = await import("@/lib/db/memory-store");
  const { CachedStore } = await import("@/lib/db/cached-store");
  (globalThis as { __wellmixStore?: unknown }).__wellmixStore = new CachedStore(
    new MemoryStore("", false),
  );
  const db = await store();
  const { seedDemo } = await import("@/lib/seed");
  const { WELLMIX_FUNCTIONS } = await import("@/lib/db/schema");
  await seedDemo();
  const { TABLES } = await import("@/lib/db/schema");
  // Da demonstração ficam só a Wellmix compradora, o administrador que monta
  // tudo e as configurações.
  const keep: Partial<Record<TableName, (row: { id: string }) => boolean>> = {
    settings: () => true,
    payment_conditions: () => true,
    parties: (r) => r.id === BUYER_PLACEHOLDER,
    users: (r) => (r as User).role === "admin",
  };
  for (const table of Object.keys(TABLES) as TableName[])
    for (const row of await db.list(table, {}))
      if (!keep[table]?.(row)) await db.remove(table, row.id);
  const put = async (table: TableName, rows: object[]) => {
    for (const row of rows) await db.create(table, inWorld(row) as never);
  };
  await put("parties", testPartyRows());
  for (const [table, rows] of Object.entries(testCatalogRows()))
    await put(table as TableName, rows);
  await put(
    "users",
    testLoginRows(WELLMIX_FUNCTIONS.map((key) => ({ key, name: key }))),
  );
  const { setSetting } = await import("@/lib/settings");
  await setSetting("autoQuoteOrders", false);
  // Números de teste em faixa própria, longe da numeração de verdade.
  for (const name of [
    "order_number",
    "request_number",
    "supplier_request_number",
    "booking_lot_number",
    "purchase_quote_number",
    "purchase_decision_number",
    "purchase_strategy_send_number",
    "sales_order_number",
    "divergence_lot_number",
    "freight_booking_number",
    "commission_agreement_number",
    "commission_payment_number",
  ])
    await db.create("counters", { key: name, value: 990_000 } as never);
  const { externalAccessFor } = await import("@/lib/services/partner-access");
  const { attachAccess } = await import("@/lib/auth/access-cache");
  const user = async (view: string) => {
    const u = (await db.get("users", inWorld(testLoginId(view))))!;
    const access = await externalAccessFor(u);
    if (access)
      attachAccess(u, {
        screens: [],
        actions: [],
        external: access.screens,
        menuHidden: access.menuHidden,
      });
    return u;
  };
  const ext: Record<string, User> = {};
  for (const p of TEST_PARTIES) ext[p.key] = await user(p.view);
  for (const [i, view] of TEST_AGENCY_MATES.entries())
    ext[`agency_mate_${i + 1}`] = await user(view);
  const team: Record<string, User> = {};
  for (const f of WELLMIX_FUNCTIONS) team[f] = await user(`fn:${f}`);
  const [admin] = await db.list("users", { filter: { role: "admin" } });
  return { admin, ext, team };
}

// -- Arquivos: o conteúdo é trocado por um só de cada tipo no retrato.
export const pdf = (name = "documento.pdf") =>
  new File(["%PDF-1.4 teste"], name, { type: "application/pdf" });
export const png = (name = "foto.png") =>
  new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], name, {
    type: "image/png",
  });
export const mp4 = (name = "video.mp4") =>
  new File([new Uint8Array([1, 2, 3])], name, { type: "video/mp4" });

export async function doc(
  user: User,
  orderId: string,
  extra: Record<string, unknown> = {},
  file: File = pdf(),
): Promise<string> {
  const { uploadDocument } = await import("@/lib/services/documents");
  return (
    await uploadDocument(user, file, {
      orderId,
      type: "import_step",
      visibility: "internal",
      ...extra,
    } as never)
  ).id;
}

const HEADER = [
  "FUNCTION/BATTERY/110/220",
  "SUPPLIER NAME",
  "DATE",
  "SKU",
  "DESCRIPTION",
  "FOB/EXW",
  "CONI US $/RMB",
  "PRICE",
  "QTY/BOX",
  "QTY/INNER",
  "N.W./PC",
  "G.W./PC",
  "CBM",
  "SIZE(CM) LENGTH",
  "SIZE(CM) WIDTH",
  "SIZE(CM) HEIGHT",
  "CAPACITY(ML)",
  "PACKAGE",
  "MATERIAL",
  "MOQ",
  "PURCHASE QTY IN PCS",
];
let sku = 0;
/** A planilha de um book, com uma foto por item. */
export function bookSheet(title: string, names: string[]): File {
  const rows = names.map((name) => [
    "USB",
    `${TEST_LABEL} Factory`,
    "2026.10.13",
    `TST-${String(++sku).padStart(4, "0")}`,
    `${TEST_LABEL} ${name}`,
    "FOB",
    "USD",
    "1.25",
    "48",
    "12",
    "0.3",
    "0.35",
    "0.12",
    "10",
    "8",
    "20",
    "350",
    "color box",
    "glass",
    "1000",
    "3000",
  ]);
  return new File(
    [xlsxBytes([{ name: "BOOKING", cells: [HEADER, ...rows] }])],
    `${TEST_LABEL} ${title}.xlsx`,
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );
}

export const familyOf = (line: string) =>
  line === CERT_LINE ? TEST_CERT_FAMILY_CODE : TEST_FAMILY_CODE;
export { TEST_LABEL, store };
