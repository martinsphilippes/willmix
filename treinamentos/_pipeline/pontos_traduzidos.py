"""Variantes dos pontos de partida para um curso traduzido.

Os pontos (`_demo/snapshots/<ponto>`) guardam o que o aluno digitou na língua do curso
original. O curso traduzido parte das variantes `<língua>-<ponto>` quando existem
(traduzir_papel.py); este script cria as que faltam (cópia do ponto original, só quando ele tem algum desses textos) e troca
nelas os textos digitados pelo aluno pela tradução de `<papel>/traducao/digitados.json`.

    python3 pontos_traduzidos.py ../fornecedor ../fornecedor-zh

Depois, rode de novo o traduzir_papel.py para as cenas apontarem para as variantes.
"""
import json
import shutil
import sys
from pathlib import Path

PONTOS = Path(__file__).resolve().parent.parent / "_demo" / "snapshots"
# Logins de fora que são da China na demonstração (os dos caminhos de dados).
LOGINS_CHINA = {"supplier.a@china.com", "supplier.b@china.com", "supplier.c@china.com", "trading@ningbo.com", "factory@foshan.com"}


def main(origem: Path, destino: Path) -> None:
    lingua = json.loads((destino / "papel.json").read_text(encoding="utf-8"))["conta"]["idioma"]
    textos = json.loads((destino / "traducao" / "digitados.json").read_text(encoding="utf-8"))["textos"]
    cenas = json.loads((origem / "cenas.json").read_text(encoding="utf-8"))["cenas"]
    salvos = {c["salvar"] for c in cenas if c.get("salvar")}
    prefixo = f"{lingua}-"
    criados = 0
    for c in cenas:
        e = c.get("estado")
        if not e or e in salvos or not (PONTOS / e / "db.json").exists():
            continue
        alvo = PONTOS / (prefixo + e)
        original = (PONTOS / e / "db.json").read_text(encoding="utf-8")
        # Toda cena do curso traduzido parte de uma variante: além dos textos digitados, a empresa dos
        # logins da China volta para a China (idioma pelo país, 19/12/2026; ver PAISES abaixo).
        if not (alvo / "db.json").exists():
            shutil.copytree(PONTOS / e, alvo, dirs_exist_ok=True)
            criados += 1
    trocados = 0
    for d in sorted(PONTOS.glob(prefixo + "*/db.json")):
        txt = d.read_text(encoding="utf-8")
        n = sum(txt.count(json.dumps(k, ensure_ascii=False)[1:-1]) for k in textos)
        if not n:
            continue
        for k, v in textos.items():
            txt = txt.replace(json.dumps(k, ensure_ascii=False)[1:-1], json.dumps(v, ensure_ascii=False)[1:-1])
        json.loads(txt)
        d.write_text(txt, encoding="utf-8")
        trocados += n
        print(d.parent.name, n)
    # Idioma pelo país (dono, 19/12/2026): nos pontos em português, os fornecedores da demonstração são
    # empresas do Brasil (`lib.paisDosLogins`); nas variantes do curso traduzido, voltam para a China e o
    # login fica na língua do curso.
    paises = 0
    for d in sorted(PONTOS.glob(prefixo + "*/db.json")):
        db = json.loads(d.read_text(encoding="utf-8"))
        empresas = set()
        for u in db.get("users", []):
            if str(u.get("email", "")).lower() in LOGINS_CHINA:
                u["locale"] = lingua
                if u.get("partyId"):
                    empresas.add(u["partyId"])
        for pt in db.get("parties", []):
            if pt.get("id") in empresas and pt.get("country") != "CN":
                pt["country"] = "CN"
                paises += 1
        d.write_text(json.dumps(db, ensure_ascii=False), encoding="utf-8")
    print(f"{criados} variantes criadas, {trocados} textos trocados, {paises} empresas de volta à China")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(sys.argv[2]))
