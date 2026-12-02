// Relatório dos pontos do caminho A (caminho-consulta.spec.ts): restaura cada ponto, entra como
// o fornecedor A e imprime as Pendências (texto das linhas e o destino), os endereços das
// consultas e a captura da tela principal (1920×1080, escala 1).
//
//   cd treinamentos/_pipeline
//   TREINO_PORTA=3201 TREINO_DADOS=.data-a node ../_demo/e2e/consulta-relatorio.mjs [pasta-das-capturas]
import fs from "node:fs";
import path from "node:path";
import { BASE, DEMO, abrirEnsaio, entrar, pararServidor, restaurarPonto } from "../../_pipeline/lib.mjs";

const FORNECEDOR = "supplier.a@china.com";
const CAPTURAS = process.argv[2] ?? path.join(DEMO, "e2e", "capturas");
fs.mkdirSync(CAPTURAS, { recursive: true });
const { consultas } = JSON.parse(fs.readFileSync(path.join(DEMO, "caminho-consulta.enderecos.json"), "utf8"));

/** Tela principal de cada ponto (o que a cena abre primeiro). */
const PONTOS = {
  "f2-m1-base": "/app",
  "f2-m3-base": "/app",
  "f2-m3-contra": `${consultas[1]}?view=item`,
  "f2-m5-base": `${consultas[1]}?view=item#amostragem`,
  "f2-m5-reprovada": `${consultas[2]}?view=item#amostragem`,
};

async function pendencias(page) {
  await page.goto(`${BASE}/app`);
  await page.waitForLoadState("networkidle").catch(() => {});
  return page.locator("main table tbody tr").evaluateAll((linhas) =>
    linhas.map((tr) => [...tr.querySelectorAll("td")]
      .map((td) => (td.innerText.trim() || td.textContent).split(/\n+/).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean).join(" · "))
      .filter(Boolean).join(" | ") + (tr.querySelector("a[href]") ? ` → ${tr.querySelector("a[href]").getAttribute("href")}` : "")));
}

for (const [ponto, tela] of Object.entries(PONTOS)) {
  await restaurarPonto(ponto);
  const { page, fechar } = await abrirEnsaio();
  await entrar(page, FORNECEDOR);
  console.log(`\n=== ${ponto} ===`);
  for (const linha of await pendencias(page)) console.log(`  ${linha}`);
  // Sem a âncora: a captura mostra o alto da tela (o cartão da amostragem já fica em cima).
  await page.goto(`${BASE}${tela.split("#")[0]}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
  const arquivo = path.join(CAPTURAS, `${ponto}.png`);
  await page.screenshot({ path: arquivo });
  console.log(`  tela principal: ${tela} (captura: ${arquivo})`);
  await fechar();
}
console.log("\nconsultas (tabela | tela do produto):");
for (const [n, url] of Object.entries(consultas)) console.log(`  nº ${n}: ${url} | ${url}?view=item`);
pararServidor();
