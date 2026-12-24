#!/usr/bin/env python3
"""Põe a apresentação (para quem é a página) no alto da página publicada do Cadastro,
depois do `empacotar.py ../cadastro --artefato`, que gera o index.html de novo.
Uso: python3 apresentar_cadastro.py"""
from pathlib import Path

TREINO = Path(__file__).resolve().parent.parent
ESTILO = "max-width:1240px;margin:0 auto;padding:10px max(5vw,16px) 0;font-size:14px;line-height:1.55;color:#3f3f46"
PAPEL, ANTIGO, NOVO = "cadastro", "Treinamento do Cadastro de produto", "Treinamento do Cadastro de produto Wellmix"
TEXTO = ('Para quem cadastra os produtos novos no portal: o time de Cadastro e o Comprador, na tela Cadastrar produto. O gerente de produto (GP) não cadastra: abre o cadastro dos itens dele só para consultar e responde as dúvidas pela conversa (Módulo 5). O vídeo foi gravado num ambiente de treino, com a integração com o Sankhya desligada: as listas do Sankhya são de exemplo e o produto fica só no portal; em produção, “Cadastrar produto” envia ao Sankhya.')

arq = TREINO / PAPEL / "_build" / "artefato" / "index.html"
s = arq.read_text(encoding="utf-8")
s = s.replace(f"<title>{ANTIGO}</title>", f"<title>{NOVO}</title>", 1)
if 'class="publico"' not in s:
    s = s.replace("</header>\n", f'</header>\n<p class="publico" style="{ESTILO}">{TEXTO}</p>\n', 1)
arq.write_text(s, encoding="utf-8")
print(PAPEL, "ok")
