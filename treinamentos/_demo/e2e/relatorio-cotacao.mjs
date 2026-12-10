// Relatório dos pontos do caminho B (cotação de compra e book do parceiro):
// restaura cada ponto, entra como o parceiro, imprime o menu e as Pendências
// (texto e destino de cada linha) e salva a captura da tela principal.
//   cd /home/user/willmix && TREINO_PORTA=3202 TREINO_DADOS=.data-b node treinamentos/_demo/e2e/relatorio-cotacao.mjs <pasta-das-capturas>
import fs from "node:fs";
import path from "node:path";
import { restaurarPonto, abrirEnsaio, entrar, pararServidor, BASE, PONTOS } from "../../_pipeline/lib.mjs";

const SAIDA = process.argv[2] ?? "/tmp/pontos";
fs.mkdirSync(SAIDA, { recursive: true });

const quoteOf = (ponto) => {
  const db = JSON.parse(fs.readFileSync(path.join(PONTOS, ponto, "db.json"), "utf8"));
  return db.purchase_quotes.at(-1)?.id;
};
const localeOf = (ponto, email) => {
  const db = JSON.parse(fs.readFileSync(path.join(PONTOS, ponto, "db.json"), "utf8"));
  return db.users.find((u) => u.login === email || u.email === email)?.locale;
};

const PONTOS_B = [
  { nome: "f2-m4-base", email: "supplier.a@china.com", tela: (q) => `/app/purchase-quotes/${q}?item=prod-jarra` },
  { nome: "f2-m4-contra", email: "supplier.a@china.com", tela: (q) => `/app/purchase-quotes/${q}` },
  { nome: "f2-m4-vencedora", email: "supplier.a@china.com", tela: null },
  { nome: "f2-m12-base", email: "trading@ningbo.com", tela: () => "/app/booking" },
  { nome: "f2-m12-enviado", email: "trading@ningbo.com", tela: null },
  { nome: "f2-m12-factory", email: "factory@foshan.com", tela: () => "/app/booking" },
];

for (const p of PONTOS_B) {
  await restaurarPonto(p.nome);
  const { page, fechar } = await abrirEnsaio({ escala: 1 });
  await entrar(page, p.email);
  console.log(`\n=== ${p.nome} (${p.email}, idioma da conta: ${localeOf(p.nome, p.email)}) ===`);
  const menu = await page.locator("[data-sidebar] a[href], aside a[href]").evaluateAll((as) =>
    [...new Set(as.map((a) => `${a.textContent.replace(/\s+/g, " ").trim()} (${a.getAttribute("href")})`))]);
  console.log("Menu:", menu.join(" | "));
  await page.goto(`${BASE}/app/notifications`);
  const avisos = (await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 400);
  console.log("Avisos:", avisos);
  await page.goto(`${BASE}/app/tasks`);
  await page.waitForLoadState("networkidle").catch(() => {});
  const linhas = await page.locator("[data-task-row]").evaluateAll((rows) =>
    rows.map((r) => ({
      texto: r.innerText.replace(/\s+/g, " ").trim(),
      destinos: [...new Set([...r.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")))],
    })));
  if (!linhas.length) {
    const vazio = (await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 300);
    console.log("Pendências: nenhuma linha ·", vazio);
  }
  for (const l of linhas) console.log(`Pendência: "${l.texto}" → ${l.destinos.join(", ")}`);
  let tela = p.tela ? p.tela(quoteOf(p.nome)) : null;
  if (!tela && p.nome === "f2-m4-vencedora") {
    const db = JSON.parse(fs.readFileSync(path.join(PONTOS, p.nome, "db.json"), "utf8"));
    const sr = db.supplier_requests.filter((r) => r.supplierId === "fornecedor-a").at(-1);
    tela = `/app/supplier-requests/${sr.id}`;
  }
  if (!tela && p.nome === "f2-m12-enviado") {
    await page.goto(`${BASE}/app/booking`);
    tela = await page.locator('main a[href^="/app/booking/lots/"]').first().getAttribute("href");
  }
  await page.goto(`${BASE}${tela}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(600);
  console.log("Tela principal:", tela, "·", (await page.locator("main h1").first().innerText().catch(() => "")).trim());
  await page.screenshot({ path: path.join(SAIDA, `${p.nome}.png`) });
  await fechar();
}
pararServidor();
