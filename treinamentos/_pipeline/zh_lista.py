#!/usr/bin/env python3
"""Ajuda para escrever as traduções: junta a lista de textos em português de um módulo
(na ordem em que aparecem) com a lista traduzida, na mesma ordem, e grava o dicionário
`<destino>/traducao/textos-mNN.json` ({português: tradução}).
  python3 zh_lista.py <pt-mNN.json> <tr-mNN.json> <destino.json>
"""
import json, sys
pt = json.load(open(sys.argv[1], encoding="utf-8"))
tr = json.load(open(sys.argv[2], encoding="utf-8"))
if len(pt) != len(tr):
    sys.exit(f"tamanhos diferentes: {len(pt)} em português × {len(tr)} traduzidos")
json.dump(dict(zip(pt, tr)), open(sys.argv[3], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(sys.argv[3], len(pt))
