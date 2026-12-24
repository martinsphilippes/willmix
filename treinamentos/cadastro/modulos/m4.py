# Cadastro · Módulo 4 · Características, certificações, embalagem e fiscal
# Blocos Características, Situação, Alimentação, Certificações (com as perguntas do memorial,
# docs/CERTIFICATION.md, "Decisões do dono", 06/12/2026), Embalagem, Fiscal, Informações adicionais
# e Supplier e Factory do Cadastrar produto (docs/PRODUCT_REGISTRATION.md). Dados: cad-s2 → cad-s3.
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))  # noqa: E702
from comum import *  # noqa: F401,F403,E402

C1 = "1 · Características"
C2 = "2 · Certificações"
C3 = "3 · Embalagem, fiscal e fornecedor"


def lista(nome: str) -> str:
    return f'select[name="f.{nome}"]'


cenas = [
    abertura("m4-a0-abertura", "Cadastro", "Características, certificações, embalagem e fiscal", 4, [
        'Neste módulo, você completa o resto do cadastro: as características, as certificações, a embalagem, o fiscal e o fornecedor.',
    ]),

    # ------------------------------------------------------------- 1 · Características
    capitulo("m4-c1-cartao", C1, 1, 3, "Características", "Composição, cores e o que o produto faz",
             "Primeiro, as características do produto."),
    tela("m4-c1-caracteristicas", C1, "cad-s2", inicio=PRODUTO, salvar="cad-s2b", tarefa="Completar as características", passos=[
        mostrar("p1", 'O bloco Características começa com perguntas de Sim ou Não: som, luz, movimento, controle remoto. Para o pote, tudo fica em Não.',
                lista("sound"), rotulo="Produto tem som",
                destaques=[{"alvo": lista("remote"), "rotulo": "Controle remoto", "em": {"em": "controle"}}]),
        mostrar("p2", 'A composição veio do book como "glass", que não está na lista do Sankhya. A tela avisa: escolha na lista.',
                '[data-registration-field="composition"]', rotulo="Composição"),
        digitar("p3", 'Digite "vid"...', busca("Composição"), "vid", rotulo="Composição", resumo="Busque a composição", acao_em=0.3),
        clicar("p4", '... e escolha "VIDRO". Este campo aceita mais de uma opção.', opcao("VIDRO"), rotulo="VIDRO", resumo="Escolha na lista"),
        mostrar("p5", 'Nas Cores solicitadas, veio a variação da Seleção, "BLACK LID", também fora da lista.',
                '[data-registration-field="requestedColor"]', rotulo="Cores solicitadas"),
        digitar("p6", 'Digite "pre"...', busca("Cores solicitadas"), "pre", rotulo="Cores solicitadas", resumo="Busque a cor", acao_em=0.3),
        clicar("p7", '... e escolha "PRETO". Quando a cor não existe na lista, a própria busca oferece incluir a cor nova no Sankhya.', opcao("PRETO"), rotulo="PRETO", resumo="Escolha na lista"),
        mostrar("p8", 'O Pantone é um texto: o código da cor, como "286 C". A lista do Sankhya só sugere, e o Pantone novo é incluído lá no envio. Aqui, ele veio do produto semelhante. E a capacidade, 1500 mililitros, veio do book.', '[data-registration-field="pantone"]', rotulo="Pantone",
                destaques=[{"alvo": campo("capacity"), "rotulo": "Capacidade", "em": {"em": "capacidade"}}]),
        mostrar("p9", 'Lava-louças, forno e micro-ondas: Sim ou Não, pelo que o fornecedor informou.', lista("dishwasher"), rotulo="Lava-louças",
                destaques=[{"alvo": lista("microwave"), "rotulo": "Micro-ondas", "em": {"em": "micro"}}]),
        mostrar("p10", 'No bloco Situação, os padrões já vêm: Solicita compra, Permite comprar e vender, e Catálogo produto, em Sim.',
                secao("Situação"), rotulo="Situação"),
        mostrar("p11", 'E o bloco Alimentação só se preenche quando o produto usa pilha ou bateria. O pote não usa.',
                secao("Alimentação (pilhas e baterias)"), rotulo="Alimentação"),
        clicar("p12", 'Grave o rascunho.', GRAVAR, rotulo="Gravar rascunho", rotulo_lado="esquerda", resumo='Clique em "Gravar rascunho"', espera=RASCUNHO),
        mostrar("p13", '"Rascunho gravado."', AVISOS, foco=False, pausa=0.4),
    ]),
    sua_vez("m4-c1-suavez", C1, "As características", [
        'Responda Sim ou Não às perguntas do produto',
        'Troque a composição e as cores que vieram fora da lista',
        'Confira o Pantone e a capacidade',
        'Confira Situação e Alimentação e grave o rascunho',
    ], "Agora é com você: pause o vídeo e complete as características."),

    # ------------------------------------------------------------- 2 · Certificações
    capitulo("m4-c2-cartao", C2, 2, 3, "Certificações", "ANATEL, INMETRO, ANVISA e o memorial",
             "Agora, as certificações."),
    tela("m4-c2-certificacoes", C2, "cad-s2b", inicio=PRODUTO, salvar="cad-s2c", tarefa="Responder as certificações", passos=[
        mostrar("p1", 'No bloco Certificações, as três primeiras vão ao Sankhya: se o produto precisa de certificação da ANATEL, do INMETRO ou da ANVISA.',
                lista("anatel"), rotulo="ANATEL",
                destaques=[{"alvo": lista("inmetro"), "rotulo": "INMETRO", "em": {"em": "INMETRO"}},
                           {"alvo": lista("anvisa"), "rotulo": "ANVISA", "em": {"em": "ANVISA"}}]),
        mostrar("p2", 'Abaixo, as perguntas do memorial de certificação. Elas ficam só no portal e começam com um traço, sem resposta.',
                lista("cmEva"), rotulo="Só no portal"),
        escolher("p3", 'Responda o que vale para o produto. Possui EVA? Não.', lista("cmEva"), "Não", rotulo="Possui EVA",
                 resumo='Responda "Possui EVA"'),
        escolher("p4", 'Possui pó, pasta, líquido ou gel? Não.', lista("cmPowder"), "Não", rotulo="Possui pó, pasta, líquido ou gel",
                 resumo="Responda a pergunta seguinte"),
        escolher("p5", 'Possui ímã? Não.', lista("cmMagnet"), "Não", rotulo="Possui ímã", resumo='Responda "Possui ímã"'),
        mostrar("p6", 'As respostas vão para o memorial que a Wellmix envia à certificadora, quando o pedido chega à certificação.',
                lista("cmMagnet"), rotulo="Memorial"),
        clicar("p7", 'Grave o rascunho.', GRAVAR, rotulo="Gravar rascunho", rotulo_lado="esquerda", resumo='Clique em "Gravar rascunho"', espera=RASCUNHO),
        mostrar("p8", '"Rascunho gravado."', AVISOS, foco=False, pausa=0.4),
    ]),
    sua_vez("m4-c2-suavez", C2, "As certificações", [
        'Diga se o produto exige ANATEL, INMETRO ou ANVISA',
        'Responda as perguntas do memorial que valem para o produto',
        'Clique em "Gravar rascunho"',
    ], "Agora é com você: pause o vídeo e responda as certificações."),

    # ------------------------------------------------- 3 · Embalagem, fiscal e fornecedor
    capitulo("m4-c3-cartao", C3, 3, 3, "Embalagem, fiscal e fornecedor", "Layout, NCM, informações e origem",
             "Por fim, a embalagem, o fiscal e o fornecedor."),
    tela("m4-c3-embalagem", C3, "cad-s2c", inicio=PRODUTO, salvar="cad-s3", tarefa="Completar embalagem, fiscal e fornecedor", passos=[
        mostrar("p1", 'Volte ao bloco Embalagem, logo depois das medidas. O tipo veio da Seleção: COLOR BOX, a caixa colorida. Falta o Layout.',
                busca("Cód. tipo embalagem"), rotulo="Cód. tipo embalagem"),
        digitar("p2", 'O Layout da embalagem é uma lista. Digite "color"...', busca("Layout da embalagem"), "color", rotulo="Layout da embalagem",
                resumo="Busque o Layout da embalagem", acao_em={"apos": "Digite"}),
        clicar("p3", '... e escolha "CAIXA COLORIDA WELLMIX".', opcao("CAIXA COLORIDA WELLMIX"), rotulo="CAIXA COLORIDA WELLMIX", resumo="Escolha na lista"),
        mostrar("p5", 'No Fiscal, o NCM já veio do item do book: é o que o despachante classificou.', campo("ncm"), rotulo="NCM"),
        mostrar("p6", 'Em Informações adicionais, veio o que a Wellmix pediu ao fornecedor na Pre-order.', 'textarea[name="f.specificationInfo"]',
                rotulo="Informações adicionais"),
        mostrar("p7", 'No último bloco, o Supplier e a Factory vêm do book quando o parceiro tem código no Sankhya. Aqui, no treino, o fornecedor não tem esse código, e os campos ficam em branco.',
                busca("Supplier no Sankhya (parceiro fornecedor preferencial)"), rotulo="Supplier no Sankhya",
                destaques=[{"alvo": busca("Factory no Sankhya (fábrica)"), "rotulo": "Factory no Sankhya", "em": {"em": "Factory"}}]),
        digitar("p8", 'O País de origem: digite "chi"...', busca("País de origem"), "chi", rotulo="País de origem",
                resumo="Busque o País de origem", acao_em={"apos": "digite"}),
        clicar("p9", '... e escolha "CHINA".', opcao("CHINA"), rotulo="CHINA", resumo="Escolha na lista"),
        digitar("p10", 'O Porto de embarque: "shen"...', busca("Porto de embarque"), "shen", rotulo="Porto de embarque",
                resumo="Busque o Porto de embarque", acao_em={"apos": "embarque"}),
        clicar("p11", '... "SHENZHEN".', opcao("SHENZHEN"), rotulo="SHENZHEN", resumo="Escolha na lista"),
        digitar("p12", 'E o Lead time de compra, em dias. Por exemplo, 45.', campo("leadTime"), "45", rotulo="Lead time de compra",
                resumo="Digite o Lead time de compra", acao_em={"apos": "exemplo"}),
        clicar("p13", 'Grave o rascunho.', GRAVAR, rotulo="Gravar rascunho", rotulo_lado="esquerda", resumo='Clique em "Gravar rascunho"', espera=RASCUNHO),
        mostrar("p14", '"Rascunho gravado." Falta só a conversa com o GP e o envio, no próximo módulo.', AVISOS, foco=False, pausa=0.6),
    ]),
    sua_vez("m4-c3-suavez", C3, "Embalagem, fiscal e fornecedor", [
        'Confira o tipo e escolha o Layout da embalagem',
        'Confira o NCM e as Informações adicionais',
        'Escolha o País de origem e o Porto de embarque',
        'Digite o Lead time de compra e grave o rascunho',
    ], "Agora é com você: pause o vídeo e complete o fim do cadastro."),

    encerramento("m4-z9-resumo", "O cadastro está completo", "Características, certificações, embalagem, fiscal e fornecedor.", [
        'Resumindo: troque pelo item da lista o que veio fora dela, responda as certificações e o memorial, confira a embalagem, o NCM e as informações, e escolha a origem.',
        'Responda ao quiz. No último módulo, a conversa com o GP e o "Cadastrar produto".',
    ]),
]

A, B, E = "m4-c1-caracteristicas", "m4-c2-certificacoes", "m4-c3-embalagem"
perguntas = [
    cenario("q1", "Fora da lista", (A, "p2"),
            'A Composição mostra: Do processo: "glass", fora da lista do Sankhya. O que fazer?',
            ['Deixar como está', 'Buscar e escolher o item da lista, "VIDRO"', 'Escrever "glass" nas Observações', 'Apagar a composição'], 1,
            'O que veio do processo fora da lista precisa ser trocado pelo item da lista do Sankhya.'),
    cenario("q2", "Mais de um", (A, "p4"),
            'O produto é de vidro com tampa de plástico. Na Composição, o que fazer?',
            ['Escolher só um', 'Escolher os dois: o campo aceita mais de uma opção', 'Criar um material novo', 'Deixar em branco'], 1,
            'Composição, cores, Pantone e sazonalidade aceitam mais de uma opção.'),
    cenario("q3", "Alimentação", (A, "p11"),
            'Quando se preenche o bloco Alimentação?',
            ['Sempre', 'Só quando o produto usa pilha ou bateria', 'Só em alimentos', 'Nunca'], 1,
            'Alimentação é para pilhas e baterias.'),
    cenario("q4", "O memorial", (B, "p2"),
            'As perguntas do memorial começam com um traço. O que isso quer dizer?',
            ['Que a resposta é Não', 'Que ainda não foram respondidas', 'Que vão ao Sankhya', 'Que são do fornecedor'], 1,
            'O traço é "sem resposta". As perguntas do memorial ficam só no portal.'),
    cenario("q5", "Para onde vai o memorial", (B, "p6"),
            'Para que servem as respostas do memorial?',
            ['Para o Sankhya', 'Para o memorial que a Wellmix envia à certificadora', 'Para o cliente', 'Para o despachante'], 1,
            'As respostas vão ao memorial de certificação do produto.'),
    cenario("q6", "O NCM", (E, "p5"),
            'De onde vem o NCM do cadastro?',
            ['Você inventa', 'Do item do book, classificado pelo despachante', 'Do cliente', 'Do Sankhya, depois do cadastro'], 1,
            'O NCM vem do item do book, que o despachante classificou na Mesa do NCM.'),
    cenario("q7", "Supplier em branco", (E, "p7"),
            'O Supplier no Sankhya está em branco. Por quê?',
            ['Porque o fornecedor não existe', 'Porque o parceiro do book ainda não tem código no Sankhya', 'Porque é opcional sempre', 'Porque o GP apagou'], 1,
            'O Supplier e a Factory vêm do book quando o parceiro tem código no Sankhya.'),
    cenario("q8", "Fim do cadastro", (E, "p1"),
            "Depois de preencher a embalagem, o fiscal e a origem, qual é o último passo deste módulo?",
            ["Pedir a aprovação do Supplier", "Trocar de Pre-order", "Gravar o rascunho", "Apagar os campos que vieram prontos"],
            2,
            'Embalagem, fiscal, origem e, por fim, o rascunho.'),
]

MODULO = {"modulo": {"id": 4, "titulo": "Características, certificações, embalagem e fiscal"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
