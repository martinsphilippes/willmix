#!/usr/bin/env python3
"""Põe a apresentação (para quem é a página) no alto das páginas publicadas do fornecedor,
depois do `empacotar.py --artefato`, que gera o index.html de novo.
Uso: python3 apresentar_fornecedor.py"""
from pathlib import Path

TREINO = Path(__file__).resolve().parent.parent
ESTILO = "max-width:1240px;margin:0 auto;padding:10px max(5vw,16px) 0;font-size:14px;line-height:1.55;color:#3f3f46"
PAGINAS = {
    "fornecedor": ("Treinamento do Fornecedor", "Treinamento do Fornecedor Wellmix",
                   "Para quem entra no portal com o login de fornecedor. Fornecedor e Supplier/Trading: todos os módulos. "
                   "Factory: os mesmos, mas Pre-orders, amostras e Pre-orders de compra só com a autorização da Wellmix. GP (parceiro): "
                   "Módulos 1, 2 e 3, porque ele lança e acompanha os books dele e não recebe Pre-order nem pedido. "
                   "Os Módulos 6 e 8 a 17 mostram partes do portal que abrem nas próximas fases do go-live "
                   "(nos Módulos 16 e 17, a resposta da Pre-order já está no portal)."),
    "fornecedor-zh": ("供应商培训", "供应商培训 Wellmix",
                      "适用于用供应商账号登录门户的人。供应商和 Supplier/Trading：全部单元。Factory：同样的单元，"
                      "但 Pre-order、样品和采购 Pre-order 需经 Wellmix 授权。GP（合作伙伴）：第 1、2 和 3 单元，因为 GP 只上传并跟进自己的 Book，"
                      "不会收到 Pre-order 或订单。第 6 单元和第 8 至 17 单元介绍的是门户上线后续阶段才开放的部分"
                      "（第 16 和 17 单元中的 Pre-order 回复已经开放）。"
                      "视频为中文讲解，字幕可选中文或葡萄牙语。<br><span lang=\"pt-BR\">Versão em chinês, com legenda em chinês ou em português.</span>"),
}
for papel, (antigo, novo, texto) in PAGINAS.items():
    arq = TREINO / papel / "_build" / "artefato" / "index.html"
    if not arq.exists():  # o outro papel ainda não foi empacotado nesta máquina
        continue
    s = arq.read_text(encoding="utf-8")
    s = s.replace(f"<title>{antigo}</title>", f"<title>{novo}</title>", 1)
    if 'class="publico"' not in s:
        s = s.replace("</header>\n", f'</header>\n<p class="publico" style="{ESTILO}">{texto}</p>\n', 1)
    arq.write_text(s, encoding="utf-8")
    print(papel, "ok")
