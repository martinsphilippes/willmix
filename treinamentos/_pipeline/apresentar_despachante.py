#!/usr/bin/env python3
"""Põe a apresentação (para quem é a página) no alto da página publicada do Despachante,
depois do `empacotar.py ../despachante --artefato`, que gera o index.html de novo.
Uso: python3 apresentar_despachante.py"""
from pathlib import Path

TREINO = Path(__file__).resolve().parent.parent
ESTILO = "max-width:1240px;margin:0 auto;padding:10px max(5vw,16px) 0;font-size:14px;line-height:1.55;color:#3f3f46"
PAPEL, ANTIGO, NOVO = "despachante", "Treinamento do Despachante", "Treinamento do Despachante Wellmix"
TEXTO = ('Para o despachante, que classifica o NCM dos itens de book na tela NCM dos books (Mesa do NCM): o primeiro acesso, as pendências e os avisos (Módulo 1) e o trabalho na Mesa: encontrar, aplicar, conferir e corrigir (Módulos 2 a 4).')

arq = TREINO / PAPEL / "_build" / "artefato" / "index.html"
s = arq.read_text(encoding="utf-8")
s = s.replace(f"<title>{ANTIGO}</title>", f"<title>{NOVO}</title>", 1)
if 'class="publico"' not in s:
    s = s.replace("</header>\n", f'</header>\n<p class="publico" style="{ESTILO}">{TEXTO}</p>\n', 1)
arq.write_text(s, encoding="utf-8")
print(PAPEL, "ok")
