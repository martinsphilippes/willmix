import { writeFileSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { TABLES, type TableName } from "@/lib/db/schema";
import { BUYER_PLACEHOLDER, TEST_TEAM_ID } from "@/lib/test-seed/base";
import { TEST_FILE_KEYS, testFileKindOf } from "@/lib/test-seed/files";
import {
  isSystemTable,
  newTestChain,
  newTestId,
  TEST_BASE,
} from "@/lib/test-seed/ids";
import { withTempStore } from "../unit/setup";

/*
 * Monta o retrato da carga de teste (docs/CARGA_TESTE.md): roda os cenários
 * em memória, troca os ids pelos de teste e grava
 * `src/lib/test-seed/snapshot.data.ts`. Rodar de novo quando o processo ou o
 * esquema mudar: `npm run test-seed:build`.
 */
withTempStore();

/** Não vão no retrato: registros do que aconteceu e o que é do sistema. */
const DROPPED: ReadonlySet<string> = new Set([
  "audit_log",
  "notifications",
  "step_touches",
  "message_reads",
  "payment_conditions",
  "users",
  "order_summaries",
  // A lista inicial de materiais é do sistema (os mesmos ids em produção).
  "materials",
]);
/** Quem cuida: vazio, para a equipe de verdade ver a pendência. */
const OWNERS = new Set(["ownerUserId"]);
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
type Row = Record<string, unknown> & { id: string };

it("monta o retrato da carga de teste", async () => {
  const { buildWorld, WORLD, bookSheet, store } =
    await import("../unit/test-seed/world");
  const { SCENARIOS } = await import("../unit/test-seed/scenarios");
  const { orderMilestoneId } = await import("@/lib/services/order-milestones");
  const w = await buildWorld();
  const db = await store();
  const tables = (Object.keys(TABLES) as TableName[]).filter(
    (t) => !isSystemTable(t) && !DROPPED.has(t),
  );
  const ids = new Map<string, string>();
  const base = new Set<string>([BUYER_PLACEHOLDER, "wellmix-estoque"]);
  const read = async (t: TableName) =>
    (await db.list(t, {
      includeSankhyaLoad: true,
      includeTestLogins: true,
    } as never)) as unknown as Row[];
  for (const t of tables) for (const r of await read(t)) base.add(r.id);

  const chains: Record<string, string> = {};
  for (const [name, run] of Object.entries(SCENARIOS)) {
    await run(w);
    const chain = newTestChain();
    chains[chain] = name;
    for (const t of tables)
      for (const r of await read(t))
        if (!base.has(r.id) && !ids.has(r.id)) ids.set(r.id, newTestId(chain));
  }

  const swap = (text: string) => {
    let out = text
      .replaceAll(WORLD, `tst-${TEST_BASE}-`)
      .replaceAll(w.admin.id, TEST_TEAM_ID)
      .replace(UUID, (u) => ids.get(u) ?? u);
    // Ids que não são uuid (ex.: o produto nascido do pedido).
    for (const [from, to] of odd) out = out.replaceAll(from, to);
    return out;
  };
  const odd = [...ids].filter(
    ([from]) => !new RegExp(`^${UUID.source}$`).test(from),
  );

  const sizes = {
    png: readFileSync("src/lib/test-seed/assets/foto.png"),
    pdf: readFileSync("src/lib/test-seed/assets/documento.pdf"),
    webm: readFileSync("src/lib/test-seed/assets/video.webm"),
    xlsx: Buffer.from(
      await bookSheet("Planilha", ["Copo", "Prato"]).arrayBuffer(),
    ),
  };
  const out: Record<string, Row[]> = {};
  for (const t of tables) {
    const rows = (await read(t)).filter(
      (r) => r.id !== BUYER_PLACEHOLDER && r.id !== "wellmix-estoque",
    );
    if (!rows.length) continue;
    out[t] = rows.map((row) => {
      const r = { ...row };
      if (t === "documents") {
        const kind = testFileKindOf(String(r.mime));
        r.storageKey = TEST_FILE_KEYS[kind];
        if (r.thumbKey) r.thumbKey = TEST_FILE_KEYS.png;
        r.mime = {
          png: "image/png",
          pdf: "application/pdf",
          webm: "video/webm",
          xlsx: r.mime,
        }[kind];
        r.size = sizes[kind].byteLength;
        if (kind === "webm") r.name = String(r.name).replace(/\.\w+$/, ".webm");
      }
      for (const c of OWNERS) if (c in r) r[c] = null;
      if (["orders", "products", "supplier_requests"].includes(t))
        r.portalOnly = true;
      const n = JSON.parse(swap(JSON.stringify(r))) as Row;
      if (t === "order_milestones")
        n.id = orderMilestoneId(String(n.orderId), String(n.key));
      return n;
    });
  }
  // O que sobrou (lote, grupo, eventos dentro do JSON) entra na cadeia da
  // linha: só assim a visão por perfil reconhece como teste.
  const loose = new Map<string, string>();
  for (const [t, rows] of Object.entries(out))
    out[t] = rows.map((r) => {
      if (t === "order_milestones") return r;
      const chain = /^tst-([a-z0-9]{6})-/.exec(r.id)?.[1] ?? TEST_BASE;
      return JSON.parse(
        JSON.stringify(r).replace(UUID, (u) => {
          if (u.startsWith("7e57e57e")) return u;
          // Um por cadeia: o envio que juntou cenários vira um de cada.
          const key = `${chain}:${u}`;
          if (!loose.has(key)) loose.set(key, newTestId(chain));
          return loose.get(key)!;
        }),
      ) as Row;
    });

  // Conferência: nada que aponte para fora do retrato.
  const left: Record<string, number> = {};
  for (const [t, rows] of Object.entries(out))
    for (const r of rows)
      for (const [k, v] of Object.entries(r)) {
        if (t === "order_milestones" && k === "id") continue;
        const text = JSON.stringify(v) ?? "";
        for (const m of text.match(UUID) ?? [])
          if (!m.startsWith("7e57e57e")) {
            const key = `${t}.${k}`;
            left[key] = (left[key] ?? 0) + 1;
          }
      }
  // Cada linha cita só a própria cadeia (e a base).
  const crossed: Record<string, number> = {};
  for (const [t, rows] of Object.entries(out))
    for (const r of rows) {
      const own = new Set(
        [...JSON.stringify(r).matchAll(/tst-([a-z0-9]{6})-/g)]
          .map((m) => m[1])
          .filter((c) => c !== TEST_BASE),
      );
      if (own.size > 1) {
        const key = `${t}: ${[...own].map((c) => chains[c]).join(" × ")}`;
        crossed[key] = (crossed[key] ?? 0) + 1;
      }
    }
  const counts = Object.fromEntries(
    Object.entries(out).map(([t, r]) => [t, r.length]),
  );
  writeFileSync(
    process.env.TEST_SEED_REPORT ?? "/dev/null",
    JSON.stringify({ left, crossed, counts, odd: odd.length }, null, 1),
  );
  expect(left).toEqual({});
  expect(crossed).toEqual({});

  const data = { builtAt: new Date().toISOString(), chains, tables: out };
  const files = Object.fromEntries(
    Object.entries(sizes).map(([k, b]) => [k, b.toString("base64")]),
  );
  writeFileSync(
    "src/lib/test-seed/snapshot.data.ts",
    `/* Gerado por \`npm run test-seed:build\`. Não editar à mão. */\nexport const SNAPSHOT_GZ =\n  "${gzipSync(JSON.stringify(data), { level: 9 }).toString("base64")}";\nexport const TEST_FILES_B64 = ${JSON.stringify(files)};\n`,
  );
});
