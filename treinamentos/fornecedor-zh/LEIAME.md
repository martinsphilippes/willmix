# Treinamento do Fornecedor em chinês (legenda em português)

Pedido do dono (02/12/2026): a versão em chinês do treinamento do fornecedor, com a narração em mandarim, o portal gravado com a interface em chinês (ZH) e a legenda em português.

## Como é feito

Este papel não tem roteiros próprios: ele é **gerado** do papel em português (`../fornecedor/`), já juntado.

```
cd treinamentos/_pipeline
python3 juntar_cenas.py ../fornecedor           # o português, como sempre
python3 traduzir_papel.py ../fornecedor ../fornecedor-zh
```

- `papel.json`: a mesma conta, com `"idioma": "zh"` (o portal abre em chinês), título e nome do papel.
- `traducao/textos-mNN.json`: as traduções, {português: chinês}, uma por módulo (`m00` é o título, `m99` o quiz final). Texto novo ou alterado no português aparece em `traducao/faltando.json` e o `traduzir_papel.py` para até ser traduzido (`--rascunho` gera mesmo assim, com o português no lugar).
- `traducao/tela.json`: o que a tela mostra em chinês para cada texto usado como alvo das cenas (botões, títulos, avisos, valores digitados), tirado de `src/i18n` e conferido no ensaio. Os títulos de pendência e os avisos que o portal guarda em português continuam em português.
- `traducao/ancoras.json` (opcional): a palavra da fala chinesa em que o destaque ou a ação acontece. Sem âncora, valem os momentos padrão.
- Cada passo ganha `legenda` com a fala em português: o `montar.py` escreve a faixa `modulo-N.pt-BR.vtt` com esse texto, frase a frase no tempo da fala chinesa.
- Os pontos que as cenas salvam ganham o prefixo `zh-` (o ensaio em chinês não sobrescreve os do português).

## Voz e narração

`_config/voice.zh.config.json`: Piper zh_CN, voz **xiao_ya** (amostras em `_amostras-voz/`). Pronúncia dos termos latinos (Wellmix, Book, FOB, EXW, MOQ, PDF…) em `_config/pronuncias.zh.json`; a sigla que sobrar é soletrada (`normalizar_zh.py`). A conferência por STT usa o whisper em chinês e compara sílaba a sílaba (pinyin sem tom: homófonos contam como iguais).

```
.venv-stt/bin/python narrar.py ../fornecedor-zh --voz ../_config/voice.zh.config.json
node gravar.mjs ../fornecedor-zh                 # ensaio e gravação, tela em chinês
.venv-stt/bin/python montar.py ../fornecedor-zh
.venv-stt/bin/python empacotar.py ../fornecedor-zh --artefato
```

O pacote usa o mesmo player, com os textos trocados para chinês na cópia (`_pipeline/pacote/textos.zh.json`); a faixa de legenda continua "Português".
