#!/usr/bin/env python3
"""Fotos fictícias dos itens dos caminhos `caminho-ncm.spec.ts` (Mesa do NCM do despachante) e
`caminho-cad.spec.ts` (Cadastrar produto), no mesmo desenho de `gerar_fotos_book.py`
(fundo e legenda "Imagem de exemplo · treinamento"), e a arte de exemplo da Wellmix para a
Seleção de itens. Nada aqui é de produto, pessoa ou empresa real.

Uso: python3 gerar_fotos_cad_ncm.py     (Pillow e reportlab, como gerar_arquivos.py)
"""
from __future__ import annotations

from PIL import Image, ImageDraw

from gerar_arquivos import AQUI, A, L, copo, fonte, fundo, legenda, pote, sombra
from gerar_fotos_book import alca, tigela

CERAMICA = (236, 226, 210, 255)
CONTORNO = (150, 120, 96, 255)


def caneca(img, cx: int, base: int, escala: float = 1.0, cor=CERAMICA, tampa=None):
    w, h = int(300 * escala), int(330 * escala)
    sombra(img, [cx - w // 2 - 20, base - 24, cx + w // 2 + 20, base + 24])
    d = ImageDraw.Draw(img, "RGBA")
    d.arc([cx + int(w * 0.28), base - int(h * 0.80), cx + int(w * 0.85), base - int(h * 0.22)], -90, 90,
          fill=CONTORNO, width=int(26 * escala))
    d.rounded_rectangle([cx - w // 2, base - h, cx + w // 2, base], radius=int(26 * escala), fill=cor, outline=CONTORNO, width=5)
    if tampa:
        d.rounded_rectangle([cx - w // 2 - 8, base - h - int(40 * escala), cx + w // 2 + 8, base - h + 6],
                            radius=int(14 * escala), fill=tampa, outline=CONTORNO, width=4)


def arte_wellmix(nome: str, titulo: str, linha: str):
    """Arte de exemplo da embalagem (frente da caixa), como a Wellmix anexa na Seleção."""
    img = Image.new("RGB", (1200, 900), (255, 255, 255))
    d = ImageDraw.Draw(img)
    d.rectangle([60, 60, 1140, 840], fill=(191, 32, 38), outline=(140, 20, 26), width=8)
    d.rectangle([60, 60, 1140, 190], fill=(155, 24, 29))
    t = "WELLMIX"
    d.text((600 - d.textlength(t, font=fonte(96, True)) / 2, 78), t, font=fonte(96, True), fill=(255, 255, 255))
    pote(img, 600, 640, 0.75)
    d = ImageDraw.Draw(img)
    d.text((600 - d.textlength(titulo, font=fonte(48, True)) / 2, 690), titulo, font=fonte(48, True), fill=(255, 255, 255))
    d.text((600 - d.textlength(linha, font=fonte(30)) / 2, 760), linha, font=fonte(30), fill=(255, 230, 230))
    aviso = "Arte de exemplo · treinamento"
    d.text((1140 - d.textlength(aviso, font=fonte(24)), 860), aviso, font=fonte(24), fill=(90, 90, 96))
    img.save(AQUI / nome)
    print(nome)


def main():
    base = int(A * 0.78)
    fotos = [
        ("book-sz-jr10-pote.jpg", "Glass jar 1L with lid · SZ-JR10", lambda im: pote(im, 800, base + 20, 1.0)),
        ("book-sz-jr20-pote-bambu.jpg", "Glass jar 2L with bamboo lid · SZ-JR20",
         lambda im: pote(im, 800, base + 20, 1.35, tampa=(176, 132, 84))),
        ("book-gz-mg35-caneca.jpg", "Ceramic mug 350ml · GZ-MG35", lambda im: caneca(im, 760, base + 20, 1.3)),
        ("book-gz-mg45-caneca-tampa.jpg", "Ceramic mug 450ml with lid · GZ-MG45",
         lambda im: caneca(im, 760, base + 20, 1.45, cor=(214, 226, 236, 255), tampa=(214, 226, 236, 255))),
        ("book-gz-bw80-tigela.jpg", "Glass bowl 800ml · GZ-BW80", lambda im: tigela(im, 800, base + 20, 1.4)),
    ]
    for nome, titulo, desenho in fotos:
        im = fundo()
        desenho(im)
        im = legenda(im, titulo).resize((800, 600))
        im.save(AQUI / nome, quality=86)
        print(nome)
    arte_wellmix("arte-wellmix-pote-1500ml.png", "Pote de vidro 1,5 L", "com tampa preta · 12 peças por caixa")


if __name__ == "__main__":
    main()
