#!/usr/bin/env python3
"""Normalização de texto para FALA em chinês (Piper zh_CN).

O Piper em chinês lê os algarismos sozinho ("2400" → 两千四百, "2.18" → 二点一八), mas não
lê letras latinas: os termos de `_config/pronuncias.zh.json` viram a grafia de fala, e a
sigla que sobrar é soletrada com os nomes chineses das letras. A legenda e a tela ficam
com a grafia original.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PRONUNCIAS = RAIZ / "_config" / "pronuncias.zh.json"

LETRAS = {"A": "诶", "B": "比", "C": "西", "D": "迪", "E": "伊", "F": "艾夫", "G": "吉", "H": "艾尺",
          "I": "艾", "J": "杰", "K": "开", "L": "艾勒", "M": "艾马", "N": "恩", "O": "欧", "P": "皮",
          "Q": "吉吾", "R": "艾儿", "S": "艾丝", "T": "提", "U": "伊吾", "V": "维", "W": "达布留",
          "X": "艾克斯", "Y": "吾艾", "Z": "贼德"}


def carregar() -> dict:
    return json.loads(PRONUNCIAS.read_text(encoding="utf-8")) if PRONUNCIAS.exists() else {"termos": []}


def _termos() -> list[tuple[re.Pattern, str]]:
    termos = sorted(carregar().get("termos", []), key=lambda t: -len(t["escrito"]))
    return [(re.compile(rf"(?<![A-Za-z]){re.escape(t['escrito'])}(?![A-Za-z])"), t["fala"]) for t in termos]


def soletrar(m: re.Match) -> str:
    return "".join(LETRAS.get(c.upper(), "") for c in m.group(0))


def normalizar_zh(texto: str) -> str:
    t = texto
    for rx, fala in _termos():
        t = rx.sub(fala, t)
    t = re.sub(r"#\s*(\d+)", r"\1号", t)                       # "订单 #1" → "订单 1号"
    t = re.sub(r"(\d),(\d{3})(?!\d)", r"\1\2", t)               # 1,200 → 1200
    t = re.sub(r"(\d+(?:\.\d+)?)\s*%", r"百分之\1", t)
    t = re.sub(r"[A-Za-z]+(?:[-/][A-Za-z0-9]+)*", lambda m: soletrar(m) if m.group(0).isupper() or len(m.group(0)) <= 3 else m.group(0), t)
    t = t.replace("“", "").replace("”", "").replace('"', "").replace("「", "").replace("」", "")
    t = re.sub(r"\s+", " ", t)
    t = re.sub(r"(?<=[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef])\s+|\s+(?=[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef])", "", t)
    return t.strip()


def dividir_frases_zh(texto: str) -> list[str]:
    """Frase a frase: corta depois de 。！？；（e do ponto latino seguido de espaço)."""
    partes = re.split(r"(?<=[。！？；!?])\s*", texto.strip())
    return [p.strip() for p in partes if p.strip()]


DIGITOS = "零一二三四五六七八九"


def _inteiro_zh(n: int) -> str:
    """Inteiro por extenso em chinês (até centenas de milhões), como se fala: 2400 → 二千四百."""
    if n == 0:
        return "零"
    partes, unidades, grupo = [], ["", "万", "亿"], 0
    while n > 0:
        n, resto = divmod(n, 10000)
        if resto:
            txt, zero = "", False
            for i, nome in enumerate(["千", "百", "十", ""]):
                d = (resto // 10 ** (3 - i)) % 10
                if d:
                    txt += ("零" if zero and txt else "") + DIGITOS[d] + nome
                    zero = False
                else:
                    zero = True
            partes.insert(0, txt + unidades[grupo])
        grupo += 1
    t = "".join(partes)
    return t[1:] if t.startswith("一十") else t


def digitos_para_zh(texto: str) -> str:
    """Algarismos → caracteres (para comparar o roteiro com o que o reconhecedor escreveu)."""
    def num(m: re.Match) -> str:
        inteiro, _, frac = m.group(0).partition(".")
        return _inteiro_zh(int(inteiro)) + ("点" + "".join(DIGITOS[int(c)] for c in frac) if frac else "")
    return re.sub(r"\d+(?:\.\d+)?", num, texto)


def chave_zh(texto: str) -> list[str]:
    """Texto comparável na conferência por STT: grafia de fala, números por extenso e cada
    caractere pela sílaba sem tom (homófonos, como 待 e 代, contam como iguais)."""
    t = normalizar_zh(texto)
    for eq in carregar().get("stt_equivalentes", []):
        t = t.replace(eq["ouvido"], eq["escrito"])
    t = digitos_para_zh(t.replace("两", "二"))
    t = re.sub(r"[^一-鿿]", "", t)
    try:
        from pypinyin import lazy_pinyin
        return lazy_pinyin(t)
    except ImportError:
        return list(t)


if __name__ == "__main__":
    import sys
    for linha in sys.argv[1:]:
        print(normalizar_zh(linha), "|", dividir_frases_zh(linha))
