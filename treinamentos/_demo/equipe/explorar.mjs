// Exploração das telas da equipe (frente "Equipe: Book à Consulta"). Não grava pontos.
//   TREINO_PORTA=3401 TREINO_DADOS=.data-equipe node _demo/equipe/explorar.mjs <ponto|zero> <saida> <email> [passos...]
// passos: caminho ("/app/..."), "clicar:<seletor>", "dom:<texto>", "fase" (liga a fase 1 como admin)
import fs from "node:fs";
import path from "node:path";
import { BASE, abrirEnsaio, entrar, restaurarPonto, zerarDados, subirServidor } from "../../_pipeline/lib.mjs";

const [ponto, OUT, email, ...passos] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
let n = 0;
const ganchos = (page, sel = "main") => page.locator(`${sel} button, ${sel} a, ${sel} input:not([type=hidden]), ${sel} select, ${sel} textarea, ${sel} summary`).evaluateAll((els) => els.filter((e) => e.offsetParent !== null || e.type === "file").map((e) => {
  const d = [...e.attributes].filter((a) => a.name.startsWith("data-") || ["name", "aria-label", "title", "type", "href", "value"].includes(a.name)).map((a) => `${a.name}=${JSON.stringify(a.value.slice(0, 60))}`).join(" ");
  return `<${e.tagName.toLowerCase()} ${d}> ${(e.innerText || e.value || "").replace(/\s+/g, " ").trim().slice(0, 50)}`;
}));
const registrar = async (page, nome, sel = "main") => {
  await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(400);
  const base = path.join(OUT, `${String(++n).padStart(2, "0")}-${nome.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}`);
  await page.screenshot({ path: base + ".png" });
  await page.screenshot({ path: base + "-inteira.png", fullPage: true }).catch(() => {});
  console.log(`\n=== ${nome} · ${page.url().replace(BASE, "")}`);
  console.log("TEXTO: " + (await page.locator(sel).first().innerText().catch(() => "")).replace(/\n+/g, " | ").slice(0, 4000));
  if (process.env.GANCHOS !== "0") console.log("GANCHOS:\n" + (await ganchos(page, sel)).slice(0, Number(process.env.MAXG ?? 150)).join("\n"));
};

if (ponto === "zero") { await zerarDados(); } else if (ponto === "atual") { await subirServidor(); } else await restaurarPonto(ponto);
const e = await abrirEnsaio();
const { page } = e;
try {
  page.on("dialog", (d) => d.accept());
  await entrar(page, email);
  await registrar(page, "inicio");
  for (const p of passos) {
    if (p.startsWith("clicar:")) await page.locator(p.slice(7)).first().click();
    else if (p.startsWith("texto:")) await page.getByText(p.slice(6)).first().click();
    else if (p.startsWith("aside")) { await registrar(page, "menu", "aside"); continue; }
    else if (p.startsWith("entrar:")) { await entrar(page, p.slice(7)); }
    else if (p.startsWith("anexar:")) { const [s1, v] = p.slice(7).split("=>"); await page.locator(s1).first().setInputFiles(v); continue; }
    else if (p.startsWith("preencher:")) { const [s1, v] = p.slice(10).split("=>"); await page.locator(s1).first().fill(v); continue; }
    else if (p.startsWith("opcao:")) { const [s1, v] = p.slice(6).split("=>"); await page.locator(s1).first().selectOption(v); continue; }
    else if (p.startsWith("marcar:")) { await page.locator(p.slice(7)).first().check(); continue; }
    else if (p.startsWith("esperar:")) { await page.waitForTimeout(Number(p.slice(8))); }
    else if (p.startsWith("dom:")) {
      const cadeia = await page.getByText(p.slice(4)).first().evaluate((el) => {
        const linhas = [];
        for (let e = el; e && e.tagName !== "BODY"; e = e.parentElement) {
          const r = e.getBoundingClientRect();
          const d = [...e.attributes].filter((a) => a.name.startsWith("data-") || a.name === "id").map((a) => `${a.name}=${JSON.stringify(a.value.slice(0, 40))}`).join(" ");
          linhas.push(`<${e.tagName.toLowerCase()} ${d}> ${Math.round(r.width)}x${Math.round(r.height)} :: ${(e.innerText || "").replace(/\s+/g, " ").slice(0, 60)}`);
        }
        return linhas;
      });
      console.log(`\nDOM em volta de "${p.slice(4)}":\n` + cadeia.join("\n"));
      continue;
    }
    else await page.goto(BASE + p);
    await registrar(page, p);
  }
} finally { await e.fechar(); }
