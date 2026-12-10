#!/usr/bin/env node
/*
 * Sobe um treinamento em vídeo para o Supabase Storage (bucket privado
 * `training`; docs/TRAINING.md, seção 5): a página do player, o guia rápido,
 * os dados, os quadros da prática e os vídeos 720p do pacote do artifact.
 *
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… \
 *     node scripts/training-upload.mjs <pasta do papel> <curso> <língua>
 *
 * Ex.: node scripts/training-upload.mjs ../treinamentos/fornecedor-zh fornecedor zh
 * A pasta é a do papel no ramo dos treinamentos (`treinamentos/<papel>`),
 * depois de `empacotar.py --artefato` e `apresentar_fornecedor.py`.
 * Regrava por cima (upsert): rodar de novo atualiza o que mudou.
 *
 * Portal de treinamento inteiro (docs/TRAINING.md, seção 6): a pasta gerada
 * por `treinamentos/_pipeline/portal_treinamento.py` já tem o desenho do
 * bucket (`inicio/<língua>/…` e `<curso>/<língua>/…`) e sobe como está:
 *
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… \
 *     node scripts/training-upload.mjs --tree ../treinamentos/_build/portal
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const tree = process.argv[2] === "--tree";
const [dir, course, lang] = tree ? [process.argv[3], "", ""] : process.argv.slice(2);
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!dir || (!tree && (!course || !["pt", "zh"].includes(lang))) || !url || !key) {
  console.error(
    "uso: SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/training-upload.mjs <pasta> <curso> <pt|zh>",
  );
  process.exit(1);
}
const BUCKET = "training";
const auth = { apikey: key, Authorization: `Bearer ${key}` };
const MIME = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
  jpg: "image/jpeg",
  png: "image/png",
  mp4: "video/mp4",
  woff2: "font/woff2",
};
const mime = (p) => MIME[p.slice(p.lastIndexOf(".") + 1)] ?? "application/octet-stream";

async function ensureBucket() {
  const res = await fetch(`${url}/storage/v1/bucket/${BUCKET}`, { headers: auth });
  if (res.ok) return;
  const made = await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false, file_size_limit: 52428800 }),
  });
  if (!made.ok) throw new Error(`bucket: ${made.status} ${await made.text()}`);
  console.log(`bucket ${BUCKET} criado (privado)`);
}

async function put(path, body) {
  const target = tree ? path : `${course}/${lang}/${path}`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(
      `${url}/storage/v1/object/${BUCKET}/${target.split("/").map(encodeURIComponent).join("/")}`,
      {
        method: "POST",
        headers: { ...auth, "Content-Type": mime(path), "x-upsert": "true", "cache-control": "3600" },
        body,
      },
    );
    if (res.ok) return;
    const text = await res.text();
    if (attempt >= 4) throw new Error(`${target}: ${res.status} ${text}`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
}

const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

/** A página do artifact é um fragmento: ganha o esqueleto do documento. */
function page() {
  const fragment = readFileSync(join(dir, "_build/artefato/index.html"), "utf8");
  const htmlLang = lang === "zh" ? "zh-CN" : "pt-BR";
  return (
    `<!doctype html>\n<html lang="${htmlLang}"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1"></head>\n<body>\n` +
    fragment +
    "\n</body></html>\n"
  );
}

await ensureBucket();
if (tree) {
  // Só o que mora em <curso>/<língua>/ (a rota do portal não serve a raiz).
  const files = walk(dir)
    .map((p) => [relative(dir, p).split("\\").join("/"), p])
    .filter(([rel]) => rel.split("/").length >= 3);
  let sent = 0;
  const pending = [...files];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let item = pending.shift(); item; item = pending.shift()) {
        await put(item[0], readFileSync(item[1]));
        if (++sent % 40 === 0) console.log(`${sent}/${files.length}`);
      }
    }),
  );
  console.log(`portal: ${files.length} arquivos no bucket ${BUCKET}`);
  process.exit(0);
}
const files = [
  ...walk(join(dir, "assets")).map((p) => [relative(dir, p), p]),
  ["guia-rapido.html", join(dir, "guia-rapido.html")],
  ...readdirSync(join(dir, "_build/artefato"))
    .filter((n) => n.endsWith(".mp4"))
    .map((n) => [n, join(dir, "_build/artefato", n)]),
];
let done = 0;
await put("index.html", page());
const queue = [...files];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      await put(item[0].split("\\").join("/"), readFileSync(item[1]));
      if (++done % 40 === 0) console.log(`${done}/${files.length}`);
    }
  }),
);
console.log(`${course}/${lang}: ${files.length + 1} arquivos no bucket ${BUCKET}`);
