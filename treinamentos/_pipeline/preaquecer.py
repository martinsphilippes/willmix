#!/usr/bin/env python3
"""Sintetiza de uma vez, num processo só do motor, todas as frases de um papel que ainda não
estão no cache (`.cache/frases/<motor>`). O `narrar.py` depois só monta, lendo do cache: com a
voz chinesa (o modelo de pinyin leva segundos para carregar), abrir o motor uma vez por passo
deixa a narração horas mais lenta.

Uso: .venv-stt/bin/python preaquecer.py ../<papel> [--voz ../_config/voice.zh.config.json]
"""
import argparse
import json
import sys
from pathlib import Path

from audio import preparar_falas, sintetizar
from narrar import VOZ_PADRAO, carregar_voz


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("alvo")
    ap.add_argument("--voz", default=str(VOZ_PADRAO))
    ap.add_argument("--lote", type=int, default=400)
    a = ap.parse_args()
    voz = carregar_voz(Path(a.voz))
    alvo = Path(a.alvo)
    cenas = json.loads((alvo / "cenas.json" if alvo.is_dir() else alvo).read_text(encoding="utf-8"))
    textos = []
    for cena in cenas["cenas"]:
        for passo in cena.get("passos", []):
            fala = (passo.get("fala") or "").strip()
            if fala:
                textos += [f["falado"] for f in preparar_falas(fala, voz["motor"])]
    unicos = list(dict.fromkeys(textos))
    print(f"{len(unicos)} frases")
    for i in range(0, len(unicos), a.lote):
        res = sintetizar(voz["motor"], voz["cfg"], unicos[i:i + a.lote])
        print(f"lote {i // a.lote + 1}: {sum(not r['do_cache'] for r in res)} sintetizadas", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
