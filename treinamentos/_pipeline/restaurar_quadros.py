#!/usr/bin/env python3
"""Refaz `_build/quadros/<cena>/quadros.json` das cenas que não foram regravadas, a partir do
`assets/dados.js` do pacote anterior (no git): a caixa de cada passo das práticas e das
perguntas de clique. O JPEG do quadro já está em `assets/quadros/` e o empacotar.py o reusa
quando o PNG do ensaio não existe (cena gravada noutra máquina).

    python3 restaurar_quadros.py ../fornecedor [revisão do git, padrão HEAD]
"""
import json, subprocess, sys
from pathlib import Path

pasta = Path(sys.argv[1]).resolve()
rev = sys.argv[2] if len(sys.argv) > 2 else "HEAD"
rel = pasta.relative_to(Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], cwd=pasta, text=True).strip()))
src = subprocess.check_output(["git", "show", f"{rev}:{rel}/assets/dados.js"], cwd=pasta, text=True)
dados = json.loads(src[src.index("{"): src.rindex("}") + 1])
achados = {}
def guardar(img, cx):
    if not img or not cx or not img.startswith("assets/quadros/"):
        return
    nome = img.rsplit("/", 1)[-1][:-4]
    cena, passo = nome.rsplit("-", 1)
    achados.setdefault(cena, {})[passo] = cx
def andar(o):
    if isinstance(o, dict):
        img = o.get("img") or o.get("imagem")
        if isinstance(img, str):
            guardar(img, o.get("caixa"))
        for v in o.values():
            andar(v)
    elif isinstance(o, list):
        for v in o:
            andar(v)
andar(dados)
n = 0
for cena, passos in achados.items():
    destino = pasta / "_build" / "quadros" / cena / "quadros.json"
    if destino.exists():
        continue
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps([{"passo": p, "arquivo": f"{p}.png", "caixa": cx, "restaurado": True}
                                   for p, cx in passos.items()], ensure_ascii=False, indent=2))
    n += 1
print(f"{pasta.name}: {n} cena(s) com quadros restaurados do pacote anterior ({rev})")
