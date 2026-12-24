// Conferência dos pontos do caminho C (caminho-pedido.spec.ts): para cada ponto, restaura,
// entra como o fornecedor A, imprime as Pendências (texto da linha → destino), abre a tela
// principal do ponto, lista os controles que ele usa (texto visível e atributos data-*) e
// salva uma captura 1920×1080.
//
//   cd treinamentos/_pipeline && TREINO_PORTA=3203 TREINO_DADOS=.data-c node ../_demo/e2e/conferir-pedido.mjs [ponto…]
import fs from "node:fs";
import path from "node:path";
import { abrirEnsaio, BASE, DEMO, entrar, pararServidor, restaurarPonto } from "../../_pipeline/lib.mjs";

const CAPTURAS = "/tmp/claude-0/-home-user-willmix/9b742462-8df9-5b7e-be97-cc39db36a37c/scratchpad/pontos";
const END = JSON.parse(fs.readFileSync(path.join(DEMO, "e2e", "caminho-pedido.enderecos.json"), "utf8"));
for (const k of Object.keys(END)) END[k] = END[k].replace(/^https?:\/\/[^/]+/, "");
const id = (url) => url.split("/").pop();

/** Ponto → telas a conferir (a primeira é a captura). */
const PONTOS = {
  "f2-m6-diecut": [`${END.pedidoPote}/die-cut`, END.pedidoPote],
  "f2-m6-contrato": [`${END.pedidoPote}/purchase-order`, `${END.pedidoPote}/samples`],
  "f2-m6-pagamento": ["/app/account"],
  "f2-m7-base": [`/app/flow/production/inspection/${id(END.pedidoPote)}`, `${END.pedidoPote}#production`],
  "f2-m7-reprovado": [`/app/flow/production/inspection/${id(END.pedidoPote)}`],
  "f2-m8-amostras": [`${END.pedidoPote}#samples-flow`],
  "f2-m8-devolucao": [`${END.pedidoPote}#samples-flow`],
  "f2-m8-container": [`${END.pedidoPote}#container-origin`],
  "f2-m9-base": [`${END.pedidoPote}/shipping-docs`, `${END.pedidoPote}#container-origin`],
  "f2-m8-recusado": [`${END.pedidoPote}#container-origin`],
  "f2-m8-lacre": [`${END.pedidoPote}#container-origin`, `${END.pedidoPote}/shipping-docs`],
  "f2-fim": ["/app/account", `${END.pedidoPote}/shipping-docs`],
  "f2-exw-solicitacao": [`${END.consultaCopo}?view=item`, END.consultaCopo],
  "f2-exw-base": [`${END.pedidoCopo}#container-origin`],
  "f2-prog-solicitacao": [END.consultaTigela, `${END.consultaTigela}?view=item`],
  "f2-prog-filhos": [`${END.pedidoFilho}/purchase-order`, `${END.pedidoFilho}/samples`, END.pedidoFilho, END.pedidoPai, "/app/orders"],
};

const limpa = (t) => (t ?? "").replace(/\s+/g, " ").trim();

async function pendencias(page) {
  await page.goto(`${BASE}/app/tasks`);
  await page.waitForLoadState("networkidle").catch(() => {});
  return page.locator("[data-task-row]").evaluateAll((linhas) =>
    linhas.map((tr) => {
      const a = tr.querySelector("a[href]");
      return `${(tr.innerText || tr.textContent).replace(/\s+/g, " ").trim()}${a ? ` → ${a.getAttribute("href")}` : ""}`;
    }));
}

/** Controles visíveis no conteúdo, com o texto e os atributos data-*. */
async function controles(page) {
  return page.locator("main").evaluate((main) => {
    const out = [];
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    for (const el of main.querySelectorAll("button, a[href], input, select, textarea, summary")) {
      if (el.type === "hidden") continue;
      const fileHost = el.type === "file" ? el.closest("[data-die-cut-item],[data-inspection-add],[data-order-sign-file],[id*='-step-'],[data-import-featured],form") : null;
      if (!vis(el) && !fileHost) continue;
      let alvo = el;
      let data = [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `${a.name}${a.value ? `="${a.value}"` : ""}`);
      if (!data.length) {
        const pai = el.closest("[data-import-submit],[data-die-cut-item],[id*='-step-'],form[data-shipping-form],form[data-sample-order-accept]");
        if (pai) data = [`(em ${pai.id ? `#${pai.id}` : [...pai.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `${a.name}="${a.value}"`).join(" ")})`];
      }
      const texto = (alvo.innerText || alvo.getAttribute("aria-label") || alvo.getAttribute("placeholder") || alvo.getAttribute("name") || alvo.value || "").replace(/\s+/g, " ").trim().slice(0, 70);
      const tag = el.tagName.toLowerCase() + (el.type && el.tagName === "INPUT" ? `[${el.type}]` : "") + (el.name ? `[name=${el.name}]` : "");
      if (!data.length && el.tagName === "A") continue;
      out.push(`${tag} "${texto}" ${data.join(" ")}`);
    }
    return [...new Set(out)].slice(0, 70);
  });
}

const pedidos = process.argv.slice(2);
const lista = pedidos.length ? pedidos : Object.keys(PONTOS);
fs.mkdirSync(CAPTURAS, { recursive: true });
try {
  for (const nome of lista) {
    await restaurarPonto(nome);
    const e = await abrirEnsaio();
    try {
      await entrar(e.page, "supplier.a@china.com");
      console.log(`\n=== ${nome} ===`);
      const linhas = await pendencias(e.page);
      console.log(`Pendências (${linhas.length}):`);
      for (const l of linhas) console.log(`  · ${l}`);
      for (const [i, url] of PONTOS[nome].entries()) {
        await e.page.goto(`${BASE}${url}`);
        await e.page.waitForLoadState("networkidle").catch(() => {});
        // O restante do pedido aberto, para os cartões de baixo.
        const resto = e.page.locator("[data-order-rest-toggle]");
        if ((await resto.count()) && !(await e.page.locator("[data-order-rest]").evaluate((el) => el.open))) await resto.click();
        const ancora = url.split("#")[1];
        if (ancora) await e.page.locator(`#${ancora}`).first().scrollIntoViewIfNeeded().catch(() => {});
        await e.page.waitForTimeout(500);
        console.log(`Tela ${url}  (${limpa(await e.page.locator("h1").first().textContent().catch(() => ""))})`);
        if (ancora) {
          const passos = await e.page.locator(`[id^="${ancora}-step-"]`).evaluateAll((els) =>
            els.map((el) => `${el.id.replace(/^.*-step-/, "")}: ${el.innerText.replace(/\s+/g, " ").trim().slice(0, 160)}`));
          for (const p of passos) console.log(`  passo ${p}`);
        }
        for (const c of await controles(e.page)) console.log(`  ${c}`);
        if (i === 0) await e.page.screenshot({ path: path.join(CAPTURAS, `${nome}.png`) });
      }
    } finally { await e.fechar(); }
  }
} finally { pararServidor(); }
