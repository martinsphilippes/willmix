#!/usr/bin/env python3
"""Fotos fictícias dos itens dos books do caminho A (caminho-consulta.spec.ts): uma por item,
desenhadas como as de `gerar_arquivos.py` (mesmo fundo e legenda "Imagem de exemplo ·
treinamento"). Nada aqui é de produto, pessoa ou empresa real.

Uso: python3 gerar_fotos_book.py     (precisa de Pillow e reportlab, como gerar_arquivos.py)
"""
from __future__ import annotations

from PIL import ImageDraw

from gerar_arquivos import AQUI, A, copo, fundo, legenda, pote, sombra

VIDRO = (214, 232, 240, 150)
CONTORNO = (120, 150, 165, 255)


def tigela(img, cx: int, base: int, escala: float = 1.0):
    w, h = int(560 * escala), int(230 * escala)
    sombra(img, [cx - w // 2 - 20, base - 24, cx + w // 2 + 20, base + 24])
    d = ImageDraw.Draw(img, "RGBA")
    d.chord([cx - w // 2, base - 2 * h, cx + w // 2, base], 0, 180, fill=VIDRO, outline=CONTORNO, width=5)
    d.line([(cx - w // 2, base - h), (cx + w // 2, base - h)], fill=CONTORNO, width=6)


def vaso(img, cx: int, base: int, escala: float = 1.0):
    w, h = int(260 * escala), int(560 * escala)
    sombra(img, [cx - w // 2 - 20, base - 24, cx + w // 2 + 20, base + 24])
    d = ImageDraw.Draw(img, "RGBA")
    d.ellipse([cx - w // 2, base - int(h * 0.62), cx + w // 2, base], fill=VIDRO, outline=CONTORNO, width=5)
    d.rectangle([cx - w // 5, base - h, cx + w // 5, base - int(h * 0.5)], fill=VIDRO, outline=CONTORNO, width=5)


def alca(img, cx: int, base: int, escala: float = 1.0):
    """Alça à direita do copo desenhado por `copo` com a mesma escala."""
    w, h = int(230 * escala), int(330 * escala)
    d = ImageDraw.Draw(img, "RGBA")
    d.arc([cx + int(w * 0.30), base - int(h * 0.82), cx + int(w * 0.85), base - int(h * 0.22)], -90, 90,
          fill=CONTORNO, width=int(22 * escala))


def main():
    base = int(A * 0.78)
    fotos = [
        ("book-sz-jr15-pote.jpg", "Glass jar 1.5L with lid · SZ-JR15", lambda im: pote(im, 800, base + 20, 1.2)),
        ("book-sz-cp35-copo.jpg", "Glass cup 350ml · SZ-CP35", lambda im: copo(im, 800, base + 20, 1.7)),
        ("book-sz-bw50-tigela.jpg", "Glass bowl 500ml · SZ-BW50", lambda im: tigela(im, 800, base + 20, 1.2)),
        ("book-sz-vs80-vaso.jpg", "Glass vase 800ml · SZ-VS80", lambda im: vaso(im, 800, base + 20, 1.2)),
        ("book-gz-c300-copo-com-alca.jpg", "Glass cup 300ml with handle · GZ-C300",
         lambda im: (copo(im, 760, base + 20, 1.6), alca(im, 760, base + 20, 1.6))),
        ("book-gz-j150-pote-bambu.jpg", "Glass jar 1.5L with bamboo lid · GZ-J150",
         lambda im: pote(im, 800, base + 20, 1.2, tampa=(176, 132, 84))),
    ]
    for nome, titulo, desenho in fotos:
        im = fundo()
        desenho(im)
        im = legenda(im, titulo).resize((800, 600))
        im.save(AQUI / nome, quality=86)
        print(nome)


if __name__ == "__main__":
    main()
