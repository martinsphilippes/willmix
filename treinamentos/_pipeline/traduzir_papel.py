#!/usr/bin/env python3
"""Gera a versão traduzida de um papel a partir do papel em português já juntado.

Lê `<origem>/cenas.json`, `quiz.json` e `quiz-final.json` (saída do juntar_cenas.py) e escreve
os mesmos arquivos em `<destino>/`, com:
  - os textos (falas, rótulos, resumos, cartões, tarefas, cuidados, quiz) trocados pelas
    traduções de `<destino>/traducao/textos-*.json` ({português: tradução});
  - a fala em português guardada em `legenda` (a faixa .pt-BR.vtt da versão traduzida);
  - os textos da TELA usados como alvo (`texto`, `contem`, `nome`, `rotulo`, `espera.texto`,
    valores digitados) trocados pelos de `<destino>/traducao/tela.json` → "textos", e
    seletores inteiros por "seletores" (a tela gravada está na língua do papel);
  - as âncoras de tempo (`acao_em.apos`, `destaque_em.em`) da fala traduzida, de
    `<destino>/traducao/ancoras.json` ({"cena/passo": {"acao_em": "...", "destaque_em": "..."}});
    sem âncora, valem os momentos padrão (destaque no começo, ação no fim da fala).
Cabeçalho do papel (conta, idioma, título) em `<destino>/papel.json`.

Uso: python3 traduzir_papel.py ../fornecedor ../fornecedor-zh [--rascunho]
  --rascunho: escreve mesmo com textos sem tradução (ficam em português) e lista o que falta
              em `<destino>/traducao/faltando.json`.
"""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

PONTOS = Path(__file__).resolve().parent.parent / "_demo" / "snapshots"


def ler(arq: Path, padrao=None):
    return json.loads(arq.read_text(encoding="utf-8")) if arq.exists() else padrao


def gravar(arq: Path, dados) -> None:
    tmp = arq.with_suffix(arq.suffix + ".tmp")
    tmp.write_text(json.dumps(dados, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    tmp.replace(arq)


class Tradutor:
    def __init__(self, destino: Path):
        pasta = destino / "traducao"
        self.textos: dict[str, str] = {}
        for arq in sorted(pasta.glob("textos-*.json")):
            for pt, tr in ler(arq, {}).items():
                if tr:
                    self.textos[pt] = tr
        tela = ler(pasta / "tela.json", {})
        self.tela: dict[str, str] = tela.get("textos", {})
        self.seletores: dict[str, str] = tela.get("seletores", {})
        self.ancoras: dict[str, dict] = ler(pasta / "ancoras.json", {})
        self.faltando: list[str] = []

    def t(self, s):
        if not isinstance(s, str) or not s.strip():
            return s
        if s in self.textos:
            return self.textos[s]
        self.faltando.append(s)
        return s

    def alvo(self, a):
        """Alvo ou espera: troca o que depende da língua da tela."""
        if not isinstance(a, dict):
            return a
        a = dict(a)
        for k in ("texto", "contem", "nome", "rotulo"):
            if isinstance(a.get(k), str):
                a[k] = self.tela.get(a[k], a[k])
        for k in ("seletor", "some"):
            if isinstance(a.get(k), str):
                a[k] = self.seletores.get(a[k], a[k])
        if isinstance(a.get("dentro"), dict):
            a["dentro"] = self.alvo(a["dentro"])
        return a


def traduzir_quiz(tr: Tradutor, q: dict) -> dict:
    q = copy.deepcopy(q)
    for p in q["perguntas"]:
        for k in ("tema", "enunciado", "feedback"):
            if k in p:
                p[k] = tr.t(p[k])
        for k in ("alternativas", "itens"):
            if k in p:
                p[k] = [tr.t(x) for x in p[k]]
    return q


def traduzir(origem: Path, destino: Path, rascunho: bool) -> int:
    tr = Tradutor(destino)
    papel = ler(destino / "papel.json")
    cenas = ler(origem / "cenas.json")
    lingua = papel["conta"]["idioma"]
    saida = {**cenas, **papel, "titulo": papel.get("titulo") or tr.t(cenas["titulo"]),
             "modulos": [{**m, "titulo": tr.t(m["titulo"])} for m in cenas["modulos"]], "cenas": []}
    # Pontos que as próprias cenas salvam (`salvar`) ganham nome próprio na versão traduzida:
    # o ensaio dela grava a tela em outra língua e não pode sobrescrever os pontos do original.
    salvos = {c["salvar"] for c in cenas["cenas"] if c.get("salvar")}
    prefixo = f"{lingua}-"
    for c0 in cenas["cenas"]:
        c = copy.deepcopy(c0)
        if c.get("salvar"):
            c["salvar"] = prefixo + c["salvar"]
        if c.get("estado") in salvos:
            c["estado"] = prefixo + c["estado"]
        elif c.get("estado") and (PONTOS / (prefixo + c["estado"]) / "db.json").exists():
            # Variante do ponto feita para a língua (valor digitado pelo aluno já traduzido).
            c["estado"] = prefixo + c["estado"]
        c["lingua"] = lingua
        c["capitulo"] = tr.t(c["capitulo"])
        if "tarefa" in c:
            c["tarefa"] = tr.t(c["tarefa"])
        for cu in c.get("cuidados") or []:
            for k in ("erro", "solucao"):
                if k in cu:
                    cu[k] = tr.t(cu[k])
        if c.get("cartao"):
            ca = c["cartao"]
            for k in ("sobretitulo", "titulo", "subtitulo"):
                if k in ca:
                    ca[k] = tr.t(ca[k])
            if "itens" in ca:
                ca["itens"] = [tr.t(x) for x in ca["itens"]]
        if c.get("conta"):
            c["conta"] = {**c["conta"], "idioma": lingua}
        ini = c.get("inicio") or {}
        for a in ini.get("antes") or []:
            if "alvo" in a:
                a["alvo"] = tr.alvo(a["alvo"])
            if "espera" in a:
                a["espera"] = tr.alvo(a["espera"])
        for p in c.get("passos", []):
            chave = f"{c['id']}/{p['id']}"
            if p.get("fala"):
                p["legenda"] = p["fala"]
                p["fala"] = tr.t(p["fala"])
            for k in ("rotulo", "resumo"):
                if k in p:
                    p[k] = tr.t(p[k])
            for k in ("alvo", "alvo_visual", "espera"):
                if isinstance(p.get(k), dict):
                    p[k] = tr.alvo(p[k])
                elif isinstance(p.get(k), str):
                    p[k] = tr.seletores.get(p[k], p[k])
            if isinstance(p.get("valor"), str) and p["valor"] in tr.tela:
                p["valor"] = tr.tela[p["valor"]]
            anc = tr.ancoras.get(chave, {})
            if isinstance(p.get("acao_em"), dict):
                if anc.get("acao_em"):
                    p["acao_em"] = {"apos": anc["acao_em"]}
                else:
                    del p["acao_em"]
            if isinstance(p.get("destaque_em"), dict):
                if anc.get("destaque_em"):
                    p["destaque_em"] = {"em": anc["destaque_em"]}
                else:
                    del p["destaque_em"]
            for i, d in enumerate(p.get("destaques") or []):
                if "rotulo" in d:
                    d["rotulo"] = tr.t(d["rotulo"])
                if "alvo" in d:
                    d["alvo"] = tr.alvo(d["alvo"])
                if isinstance(d.get("em"), dict):
                    em = (anc.get("destaques") or [None] * 9)[i] if anc.get("destaques") else None
                    if em:
                        d["em"] = {"em": em}
                    else:
                        del d["em"]
            # Ajuste do passo só na língua traduzida (ex.: {"enter": true} quando o campo de texto
            # do português vira uma lista com busca na tela traduzida).
            if anc.get("passo"):
                p.update(anc["passo"])
        saida["cenas"].append(c)
    quiz = [traduzir_quiz(tr, q) for q in ler(origem / "quiz.json", [])]
    final = ler(origem / "quiz-final.json")
    final = traduzir_quiz(tr, final) if final else None
    faltam = list(dict.fromkeys(tr.faltando))
    (destino / "traducao").mkdir(parents=True, exist_ok=True)
    gravar(destino / "traducao" / "faltando.json", faltam)
    if faltam and not rascunho:
        print(f"{len(faltam)} texto(s) sem tradução: veja {destino / 'traducao' / 'faltando.json'}")
        return 1
    gravar(destino / "cenas.json", saida)
    gravar(destino / "quiz.json", quiz)
    if final:
        gravar(destino / "quiz-final.json", final)
    print(f"{destino.name}: {len(saida['cenas'])} cenas · {len(faltam)} sem tradução")
    return 0


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    sys.exit(traduzir(Path(args[0]).resolve(), Path(args[1]).resolve(), "--rascunho" in sys.argv))
