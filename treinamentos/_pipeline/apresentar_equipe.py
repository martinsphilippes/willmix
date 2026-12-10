#!/usr/bin/env python3
"""Põe a apresentação (para quem é a página) no alto da página publicada da Equipe Wellmix,
depois do `empacotar.py ../equipe --artefato`, que gera o index.html de novo.
Uso: python3 apresentar_equipe.py"""
from pathlib import Path

TREINO = Path(__file__).resolve().parent.parent
ESTILO = "max-width:1240px;margin:0 auto;padding:10px max(5vw,16px) 0;font-size:14px;line-height:1.55;color:#3f3f46"
PAPEL, ANTIGO, NOVO = "equipe", "Treinamento da Equipe Wellmix", "Treinamento da Equipe Wellmix: do book à consulta"
TEXTO = ('Para a equipe interna na fase 1 do go-live, o gerente de produto e o Comprador: o primeiro acesso e o Backlog '
         '(Módulos 1 e 2), os books: importar, trabalhar, fechar e importar vários (Módulos 3 a 6), a Seleção de itens e a '
         'consulta conjunta (Módulos 7 e 8), a Consulta (Módulo 9) e o pedido da consulta (Módulo 10).')

arq = TREINO / PAPEL / "_build" / "artefato" / "index.html"
s = arq.read_text(encoding="utf-8")
s = s.replace(f"<title>{ANTIGO}</title>", f"<title>{NOVO}</title>", 1)
if 'class="publico"' not in s:
    s = s.replace("</header>\n", f'</header>\n<p class="publico" style="{ESTILO}">{TEXTO}</p>\n', 1)
arq.write_text(s, encoding="utf-8")
print(PAPEL, "ok")
