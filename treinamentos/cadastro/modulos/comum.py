"""Alvos comuns dos módulos do Cadastro (Cadastrar produto, docs/PRODUCT_REGISTRATION.md)."""
from roteiro_util import *  # noqa: F401,F403

POTE = "Glass jar 1.5L with lid"
LISTA = "/app/product-registration"
# A tela do produto tem o id da Pre-order do pote, que muda a cada preparação dos dados
# (_demo/e2e/caminho-cad.spec.ts grava os endereços): refaça o juntar_cenas depois dela.
import json as _json  # noqa: E402
from pathlib import Path as _Path  # noqa: E402
_END = _json.loads((_Path(__file__).resolve().parents[2] / "_demo" / "caminho-cad.enderecos.json").read_text())
POTE_ID = _END["consultas"]["pote"].rstrip("/").split("/")[-1]
PRODUTO = f"/app/product-registration/{POTE_ID}"
NO_PRODUTO = {"url": "/app/product-registration/[^?#]+", "rede": True}
RASCUNHO = {"url": "registration=saved", "rede": True}
GRAVAR = "[data-registration-submit=draft]"
CADASTRAR = "[data-registration-submit=register]"
AVISOS = "[data-registration-notices]"


def campo(nome: str) -> str:
    """Campo digitado do formulário, pelo nome (f.<id>)."""
    return f'input[name="f.{nome}"]'


def busca(rotulo: str) -> str:
    """Campo de lista com busca (listas do Sankhya), pelo rótulo."""
    return f'input[data-registration-lookup-input][aria-label="{rotulo}"]'


def opcao(texto: str) -> dict:
    return sel("[role=option]", texto)


def secao(nome: str) -> dict:
    """O quadro de uma seção do formulário (o título fica dentro do cabeçalho)."""
    return titulo(nome, 2)
