// Despeja os dicionários do portal (pt e zh, mesmas chaves) num JSON, para o tradutor dos
// treinamentos achar o texto chinês exato de cada botão e campo da tela.
//   node i18n_dump.mjs <saida.json>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { createJiti } = await import(path.join(REPO, "node_modules/jiti/lib/jiti.mjs"));
const jiti = createJiti(import.meta.url, { alias: { "@": path.join(REPO, "src") } });
const { pt, zh } = await jiti.import(path.join(REPO, "src/i18n/dictionaries.ts"));
const saida = {};
for (const k of Object.keys(pt)) saida[k] = { pt: pt[k], zh: zh[k] };
fs.writeFileSync(process.argv[2], JSON.stringify(saida, null, 0));
console.log(Object.keys(saida).length, "chaves");
