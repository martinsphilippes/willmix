#!/usr/bin/env python3
"""Portal de treinamento (o "portalzinho"): uma página de entrada com o mapa das trilhas e um card
por curso, mais cada curso pronto ao lado, para subir de uma vez (Storage do portal ou outra
plataforma). Lê o catálogo em _config/portal.json e os cursos empacotados (empacotar.py --artefato
e, no fornecedor, apresentar_fornecedor.py).

Uso:
  python3 portal_treinamento.py              # _build/portal/ (+ _build/portal-treinamento.zip)
  python3 portal_treinamento.py --artefato   # _build/portal-artefato/ (página para revisão; os
                                             # cursos abrem pelos links publicados do catálogo)

Estrutura de _build/portal/ (a mesma do Storage, bucket `training`, docs/TRAINING.md seção 5):
  index.html                     -> leva para inicio/pt/index.html
  inicio/<pt|zh>/index.html      a página de entrada
  <curso>/<língua>/index.html    o player do curso, com "Todos os treinamentos" no alto
  <curso>/<língua>/guia-rapido.html, assets/**, modulo-N.mp4 (720p)
Curso do catálogo sem pacote ainda aparece como "Em produção", sem link.
"""
from __future__ import annotations

import html
import json
import re
import shutil
import sys
import zipfile
from pathlib import Path

TREINO = Path(__file__).resolve().parent.parent
CAT = json.loads((TREINO / "_config" / "portal.json").read_text(encoding="utf-8"))
MARCA = TREINO / "_config" / "marca"
LINGUAS = ("pt", "zh")

TX = {
    "pt": {
        "lang": "pt-BR", "titulo": "Treinamento do Portal Wellmix", "nome_pagina": "Treinamento Wellmix",
        "sub": "Vídeos curtos com a tela de verdade, prática clicável e quiz em cada módulo. Escolha o curso do seu papel.",
        "mapa": "O que cada curso ensina", "fase1": "Liberado no go-live (fase 1)", "fase2": "Próximas fases",
        "modulos": "módulos", "modulo": "módulo", "min": "min", "comecar": "Começar", "continuar": "Continuar", "rever": "Rever o curso", "concluido": "Curso concluído", "guia": "Guia rápido",
        "producao": "Em produção", "idioma": {"pt": "Português", "zh": "Chinês"},
        "narra": {"pt": "Narração em português", "zh": "Narração em chinês, legenda em chinês ou português"},
        "progresso": "{f} de {t} quizzes feitos", "final_ok": "Prova final: {n}%", "final": "Prova final",
        "rodape": "Narração em voz sintética. Telas gravadas em ambiente de demonstração, com dados fictícios.",
        "voltar": "Todos os treinamentos", "outra": "中文",
    },
    "zh": {
        "lang": "zh-CN", "titulo": "Wellmix 门户培训", "nome_pagina": "Wellmix 培训",
        "sub": "真实界面的短视频、可点击的练习和每个单元的测验。请选择与您角色对应的课程。",
        "mapa": "每门课程的内容", "fase1": "上线第一阶段开放", "fase2": "后续阶段",
        "modulos": "个单元", "modulo": "个单元", "min": "分钟", "comecar": "开始", "continuar": "继续", "rever": "复习课程", "concluido": "课程已完成", "guia": "快速指南",
        "producao": "制作中", "idioma": {"pt": "葡萄牙语", "zh": "中文"},
        "narra": {"pt": "葡萄牙语讲解", "zh": "中文讲解，中文或葡萄牙语字幕"},
        "progresso": "已完成 {f}/{t} 个测验", "final_ok": "期末考试：{n}%", "final": "期末考试",
        "rodape": "合成语音讲解。界面录制于演示环境，数据均为虚构。",
        "voltar": "全部培训", "outra": "Português",
    },
}


def ler_dados(pasta: Path) -> dict | None:
    arq = pasta / "assets" / "dados.js"
    if not arq.exists():
        return None
    s = arq.read_text(encoding="utf-8")
    return json.loads(s[s.index("{"):s.rstrip().rstrip(";").rindex("}") + 1])


def cursos() -> list[dict]:
    lista = []
    for c in CAT["cursos"]:
        pasta = TREINO / c["pasta"]
        d = ler_dados(pasta) if (pasta / "_build" / "artefato" / "index.html").exists() else None
        mods = [m for m in (d or {}).get("modulos", []) if not m.get("final")]
        lista.append({**c, "pronto": bool(d), "papel": (d or {}).get("papel", ""),
                      "temFinal": any(m.get("final") for m in (d or {}).get("modulos", [])),
                      "corteFinal": next((round(((m.get("quiz") or {}).get("corte") or 0.8) * 100)
                                          for m in (d or {}).get("modulos", []) if m.get("final")), 80),
                      "mods": [{"id": m["id"], "t": m["titulo"], "d": round(m.get("duracao", 0))} for m in mods]})
    return lista


def pagina(lingua: str, lista: list[dict], links: dict[str, str], artefato: bool) -> str:
    t = TX[lingua]
    dados = {"t": t, "lingua": lingua, "estacoes": CAT["estacoes"], "grupos": CAT["grupos"],
             "proximas": CAT["proximas"][lingua],
             "cursos": [{**c, "href": links.get(f"{c['id']}/{c['lingua']}", ""),
                         "guia": "" if artefato else links.get(f"{c['id']}/{c['lingua']}", "").replace("index.html", "guia-rapido.html")}
                        for c in lista]}
    fonte = "assets/Geist-latin.woff2"
    outra = "" if artefato else f'<a class="lingua" href="../{"zh" if lingua == "pt" else "pt"}/index.html">{t["outra"]}</a>'
    corpo = (PAGINA.replace("__LANG__", t["lang"]).replace("__TITULO__", html.escape(t["titulo"]))
             .replace("__SUB__", html.escape(t["sub"])).replace("__MAPA__", html.escape(t["mapa"]))
             .replace("__OUTRA__", outra).replace("__FONTE__", fonte).replace("__RODAPE__", html.escape(t["rodape"]))
             .replace("__DADOS__", json.dumps(dados, ensure_ascii=False).replace("</", "<\\/")))
    cab = (f"<title>{html.escape(t['nome_pagina'])}</title>\n"
           '<meta name="claude:search" content="Página de entrada dos treinamentos em vídeo do Portal Wellmix: '
           'um mapa mostra que etapas do processo cada curso ensina e, abaixo, um card por curso com os módulos, '
           'a duração e o botão para começar. Catálogo de cursos, trilha de aprendizagem.">\n'
           '<meta name="claude:viewport-fit-sides" content="cover">\n')
    if artefato:
        return cab + corpo
    return (f'<!doctype html>\n<html lang="{t["lang"]}"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
            + cab + "</head><body>\n" + corpo + "\n</body></html>\n")


def pagina_curso(c: dict) -> str:
    """O fragmento do artefato do curso vira documento inteiro, com a volta para a entrada."""
    t = TX[c["lingua"]]
    frag = (TREINO / c["pasta"] / "_build" / "artefato" / "index.html").read_text(encoding="utf-8")
    frag = frag.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', "")
    volta = (f'<a class="voltar" href="../../inicio/{c["lingua"]}/index.html" style="color:#bf2026;font-weight:600;'
             f'text-decoration:none;white-space:nowrap">← {html.escape(t["voltar"])}</a>')
    frag = frag.replace('<a class="guia"', volta + '\n  <a class="guia"', 1)
    titulo = re.search(r"<title>.*?</title>", frag, re.S).group(0)
    frag = frag.replace(titulo, "", 1)
    return (f'<!doctype html>\n<html lang="{t["lang"]}"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">\n{titulo}\n</head><body>\n'
            + frag.strip() + "\n</body></html>\n")


def copiar_curso(c: dict, destino: Path) -> None:
    pasta = TREINO / c["pasta"]
    alvo = destino / c["id"] / c["lingua"]
    if alvo.exists():
        shutil.rmtree(alvo)
    shutil.copytree(pasta / "assets", alvo / "assets")
    shutil.copy(pasta / "guia-rapido.html", alvo / "guia-rapido.html")
    for v in sorted((pasta / "_build" / "artefato").glob("modulo-*.mp4")):
        shutil.copy(v, alvo / v.name)
    (alvo / "index.html").write_text(pagina_curso(c), encoding="utf-8")


def main() -> None:
    lista = cursos()
    artefato = "--artefato" in sys.argv
    if artefato:
        destino = TREINO / "_build" / "portal-artefato"
        destino.mkdir(parents=True, exist_ok=True)
        (destino / "assets").mkdir(exist_ok=True)
        shutil.copy(MARCA / "Geist-latin.woff2", destino / "assets" / "Geist-latin.woff2")
        shutil.copy(MARCA / "wellmix-logo.svg", destino / "assets" / "logo.svg")
        links = {f"{c['id']}/{c['lingua']}": c.get("artefato", "") for c in CAT["cursos"]}
        (destino / "index.html").write_text(pagina("pt", lista, links, True), encoding="utf-8")
        print(f"artefato: {destino / 'index.html'}")
        return
    destino = TREINO / "_build" / "portal"
    if destino.exists():
        shutil.rmtree(destino)
    destino.mkdir(parents=True)
    links = {}
    for c in lista:
        if c["pronto"]:
            copiar_curso(c, destino)
            links[f"{c['id']}/{c['lingua']}"] = f"../../{c['id']}/{c['lingua']}/index.html"
    for lingua in LINGUAS:
        alvo = destino / "inicio" / lingua
        (alvo / "assets").mkdir(parents=True)
        shutil.copy(MARCA / "Geist-latin.woff2", alvo / "assets" / "Geist-latin.woff2")
        shutil.copy(MARCA / "wellmix-logo.svg", alvo / "assets" / "logo.svg")
        (alvo / "index.html").write_text(pagina(lingua, lista, links, False), encoding="utf-8")
    (destino / "index.html").write_text(
        '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=inicio/pt/index.html">'
        '<title>Treinamento Wellmix</title><a href="inicio/pt/index.html">Treinamento Wellmix</a>\n', encoding="utf-8")
    zipado = TREINO / "_build" / "portal-treinamento.zip"
    with zipfile.ZipFile(zipado, "w", zipfile.ZIP_STORED) as z:
        for arq in sorted(destino.rglob("*")):
            if arq.is_file():
                z.write(arq, Path("treinamento") / arq.relative_to(destino))
    for c in lista:
        print(f"{c['id']}/{c['lingua']}: " + (f"{len(c['mods'])} módulos" if c["pronto"] else "em produção"))
    print(f"portal: {destino} · zip {zipado.stat().st_size / 1e6:.0f} MB")


PAGINA = r"""<style>
/* VOICE work: a catalogue for colleagues and partners, calm and exact
   IDEA the timetable board of a line: process stations across, one row per course, cells lit where it stops
   PICTURE the route board: 8 stations (fase 1 bracketed), each course a row of joined red cells
   COLOUR white ground, graphite ink, Wellmix red leading, warm grey for later phases; night graphite
   TYPE Geist 700 display + Geist text (the portal's own face)
   LAYOUT title band with language at right; route board full width; then course cards in two columns, one on phone */
@font-face{font-family:"Geist";font-weight:100 900;src:url("__FONTE__") format("woff2")}
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#141518);--ink:light-dark(#17181c,#f1f1f3);--soft:light-dark(#5c6069,#a6a9b1);--line:light-dark(#e2e3e7,#2c2e34);--panel:light-dark(#f5f5f6,#1c1d21);--red:light-dark(#bf2026,#e5484d);--red-dk:light-dark(#9b181d,#ff8a8d);--later:light-dark(#d9d6d0,#3a3b40);--ok:light-dark(#1f7a45,#4cc38a)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Geist",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-x:clip}
.band{padding-block:clamp(24px,3.5vw,48px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
.wrap{max-width:1240px;margin:0 auto}
.topo{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.topo img{height:34px}
.topo .lingua{margin-left:auto;color:var(--red);font-weight:600;text-decoration:none;border:1px solid var(--line);padding:8px 14px;border-radius:8px}
h1{font-size:clamp(32px,4.4vw,48px);line-height:1.05;letter-spacing:-.02em;margin:22px 0 10px;max-width:16em}
.sub{margin:0;color:var(--soft);max-width:62ch;font-size:17px}
.mapa{border-top:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--panel)}
h2{font-size:22px;letter-spacing:-.01em;margin:0 0 16px}
.board{display:flex;flex-direction:column;gap:8px}
.r{display:grid;grid-template-columns:minmax(150px,1.3fr) repeat(8,minmax(0,1fr));column-gap:4px;align-items:center}
.fase{font-size:13px;font-weight:600;padding-bottom:4px;border-bottom:2px solid var(--red);color:var(--red-dk)}
.fase.f2{border-color:var(--later);color:var(--soft)}
.st{font-size:13px;color:var(--soft);text-align:center;padding-bottom:4px}
.rl{font-weight:600;font-size:15px;line-height:1.25;padding-right:10px;text-decoration:none;color:var(--ink)}
.rl small{display:block;font-weight:400;color:var(--soft);font-size:13px}
.cell{height:30px;background:var(--bg);border:1px solid var(--line)}
.cell.on{background:var(--red);border-color:var(--red)}
.cell.on.later{background:color-mix(in srgb,var(--red) 45%,var(--bg));border-color:transparent}
.cell.on+.cell.on{margin-left:-5px}
.cell.first{border-radius:6px 0 0 6px}.cell.last{border-radius:0 6px 6px 0}.cell.first.last{border-radius:6px}
.mob{display:none}
.grupo{margin:0 0 14px;font-size:22px}
.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-bottom:34px}
.card{border:1px solid var(--line);border-radius:12px;padding:20px;display:flex;flex-direction:column;gap:10px;background:var(--bg)}
.card h3{margin:0;font-size:21px;letter-spacing:-.01em;line-height:1.2}
.meta{display:flex;flex-wrap:wrap;gap:6px 14px;color:var(--soft);font-size:14px}
.meta b{color:var(--ink);font-weight:600;white-space:nowrap}
.card p{margin:0}
.mods{margin:4px 0 0;padding:0;list-style:none;columns:2 220px;column-gap:20px;font-size:14px}
.mods li{display:flex;gap:8px;padding:5px 0;border-bottom:1px solid var(--line);break-inside:avoid}
.mods .n{color:var(--red-dk);font-weight:600;font-variant-numeric:tabular-nums;min-width:1.6em}
.mods .tt{flex:1}.mods time{color:var(--soft);font-variant-numeric:tabular-nums;white-space:nowrap}
.mods li.feito .n::after{content:" ✓";color:var(--ok)}
.prog{font-size:14px;color:var(--ok);font-weight:600;min-height:1.3em}
.acoes{display:flex;gap:10px;flex-wrap:wrap;margin-top:auto;padding-top:6px}
.btn{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:8px;font-weight:600;text-decoration:none}
.btn.pri{background:var(--red);color:#fff}.btn.pri:hover{background:var(--red-dk)}
.btn.sec{border:1px solid var(--line);color:var(--ink)}
.btn:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
.espera{color:var(--soft);font-weight:600;font-size:14px;border:1px dashed var(--line);border-radius:8px;padding:10px 14px}
.rodape{color:var(--soft);font-size:13px;border-top:1px solid var(--line)}
@media(max-width:820px){.cards{grid-template-columns:minmax(0,1fr)}}
@media(max-width:640px){.r{grid-template-columns:repeat(8,minmax(0,1fr));row-gap:4px}.r.cab{display:none}.rl{grid-column:1/-1;margin-top:10px}.cell{height:18px}.mob{display:block;grid-column:1/-1;font-size:13px;color:var(--soft)}}
</style>
<div class="band"><div class="wrap">
  <div class="topo"><img src="assets/logo.svg" alt="Wellmix">__OUTRA__</div>
  <h1>__TITULO__</h1>
  <p class="sub">__SUB__</p>
</div></div>
<div class="band mapa"><div class="wrap">
  <h2>__MAPA__</h2>
  <div class="board" id="board" role="table" aria-label="__MAPA__"></div>
</div></div>
<div class="band"><div class="wrap" id="lista"></div></div>
<div class="band rodape"><div class="wrap"><p id="proximas"></p><p>__RODAPE__</p></div></div>
<script>
{
const D = __DADOS__, T = D.t, L = D.lingua;
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mm = s => Math.max(1, Math.round(s / 60));
const ler = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const ancora = c => "curso-" + c.id + "-" + c.lingua;
const est = D.estacoes, f1 = est.filter(e => e.fase === 1).length;
let h = `<div class="r cab"><div class="fase" style="grid-column:2/span ${f1}">${esc(T.fase1)}</div>`
      + `<div class="fase f2" style="grid-column:${2 + f1}/span ${est.length - f1}">${esc(T.fase2)}</div></div>`
      + `<div class="r cab" role="row"><span></span>` + est.map(e => `<div class="st" role="columnheader">${esc(e[L])}</div>`).join("") + `</div>`;
D.cursos.forEach(c => {
  const dur = c.mods.reduce((a, m) => a + m.d, 0);
  h += `<div class="r" role="row"><a class="rl" href="#${ancora(c)}">${esc(c.titulo[L])}<small>${c.pronto ? `${c.mods.length} ${esc(c.mods.length === 1 ? T.modulo : T.modulos)} · ${mm(dur)} ${esc(T.min)}` : esc(T.producao)}</small></a>`;
  est.forEach((e, i) => {
    const on = c.cobre.includes(e.id), prev = i > 0 && c.cobre.includes(est[i - 1].id), next = i < est.length - 1 && c.cobre.includes(est[i + 1].id);
    h += `<div class="cell${on ? " on" : ""}${on && e.fase > 1 ? " later" : ""}${on && !prev ? " first" : ""}${on && !next ? " last" : ""}" title="${esc(e[L])}"></div>`;
  });
  h += `<div class="mob">${esc(c.cobre.map(id => est.find(e => e.id === id)[L]).join(" · "))}</div></div>`;
});
document.getElementById("board").innerHTML = h;
const card = c => {
  const dur = c.mods.reduce((a, m) => a + m.d, 0);
  const feitos = c.mods.filter(m => ler("treino:" + c.papel + ":quiz-" + m.id)), fin = ler("treino:" + c.papel + ":quiz-final");
  let prog = "";
  if (c.pronto && (feitos.length || fin)) prog = T.progresso.replace("{f}", feitos.length).replace("{t}", c.mods.length) + (fin ? " · " + T.final_ok.replace("{n}", fin.nota) : "");
  const ids = new Set(feitos.map(m => m.id));
  // Concluído (dono, 15/12/2026): todos os quizzes dos módulos feitos e, com prova final,
  // aprovado ou sem tentativas: aí o botão é "Rever o curso", não "Continuar".
  const st = ler("treino:" + c.papel + ":final"), tent = (st && st.tent || []).filter(t => t && t.fim);
  const finalFeita = !c.temFinal || tent.some(t => t.nota >= c.corteFinal) || tent.length >= 3;
  const concluido = c.pronto && c.mods.length > 0 && feitos.length >= c.mods.length && finalFeita;
  if (concluido) prog = T.concluido + (fin ? " · " + T.final_ok.replace("{n}", fin.nota) : "");
  return `<article class="card" id="${ancora(c)}"><h3>${esc(c.titulo[L])}</h3>
    <div class="meta">${c.pronto ? `<b>${c.mods.length} ${esc(c.mods.length === 1 ? T.modulo : T.modulos)}</b><b>${mm(dur)} ${esc(T.min)}</b>` : ""}<span>${esc(T.narra[c.lingua])}</span></div>
    <p>${esc(c.publico[L])}</p>
    ${c.pronto ? `<ol class="mods">${c.mods.map(m => `<li class="${ids.has(m.id) ? "feito" : ""}"><span class="n">${m.id}</span><span class="tt">${esc(m.t)}</span><time>${mm(m.d)} ${esc(T.min)}</time></li>`).join("")}${c.temFinal ? `<li><span class="n">★</span><span class="tt">${esc(T.final)}</span><time></time></li>` : ""}</ol>` : ""}
    <p class="prog">${esc(prog)}</p>
    <div class="acoes">${c.pronto && c.href ? `<a class="btn pri" href="${esc(c.href)}">${esc(concluido ? T.rever : prog ? T.continuar : T.comecar)}</a>${c.guia ? `<a class="btn sec" href="${esc(c.guia)}">${esc(T.guia)}</a>` : ""}` : `<span class="espera">${esc(T.producao)}</span>`}</div>
  </article>`;
};
document.getElementById("lista").innerHTML = D.grupos.map(g => {
  const cs = D.cursos.filter(c => c.grupo === g.id);
  return cs.length ? `<h2 class="grupo">${esc(g[L])}</h2><div class="cards">${cs.map(card).join("")}</div>` : "";
}).join("");
document.getElementById("proximas").textContent = D.proximas;
}
</script>"""

if __name__ == "__main__":
    main()
