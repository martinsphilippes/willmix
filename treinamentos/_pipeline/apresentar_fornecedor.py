#!/usr/bin/env python3
"""Põe a apresentação (para quem é a página) no alto das páginas publicadas do fornecedor,
depois do `empacotar.py --artefato`, que gera o index.html de novo.
Uso: python3 apresentar_fornecedor.py"""
from pathlib import Path

TREINO = Path(__file__).resolve().parent.parent
ESTILO = "max-width:1240px;margin:0 auto;padding:10px max(5vw,16px) 0;font-size:14px;line-height:1.55;color:#3f3f46"
PAGINAS = {
    "fornecedor": ("Treinamento do Fornecedor", "Treinamento do Fornecedor Wellmix",
                   "Para quem entra no portal como fornecedor: Fornecedor, Supplier/Trading, Factory e GP. O Módulo 12 "
                   "(lançar o próprio book) é para Supplier/Trading, Factory e GP. Os Módulos 6 a 11 mostram partes do "
                   "portal que abrem nas próximas fases do go-live."),
    "fornecedor-zh": ("供应商培训", "供应商培训 Wellmix",
                      "适用于以供应商身份登录门户的所有人：供应商、Supplier/Trading、Factory 和 GP。第 12 单元（自己上传 Book）"
                      "适用于 Supplier/Trading、Factory 和 GP。第 6 至 11 单元介绍的是门户上线后续阶段才开放的部分。"
                      "视频为中文讲解，字幕为葡萄牙语。<br><span lang=\"pt-BR\">Versão em chinês, com legenda em português.</span>"),
}
for papel, (antigo, novo, texto) in PAGINAS.items():
    arq = TREINO / papel / "_build" / "artefato" / "index.html"
    s = arq.read_text(encoding="utf-8")
    s = s.replace(f"<title>{antigo}</title>", f"<title>{novo}</title>", 1)
    if 'class="publico"' not in s:
        s = s.replace("</header>\n", f'</header>\n<p class="publico" style="{ESTILO}">{texto}</p>\n', 1)
    arq.write_text(s, encoding="utf-8")
    print(papel, "ok")
