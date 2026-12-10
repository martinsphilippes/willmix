# Cadastro · Módulo 3 · Identificação e medidas
# Blocos Identificação e Medidas e pesos do Cadastrar produto (docs/PRODUCT_REGISTRATION.md,
# "Cabeçalho, conversa com o GP e ordem dos blocos", 30/11/2026; listas do Sankhya com busca,
# 27/11/2026; condicionais da inner, 29/11/2026). Sem a lista de grupos do Sankhya (modo memória),
# a tela oferece as linhas do portal e avisa: a fala diz isso. Dados: cad-s1 → cad-s2.
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))  # noqa: E702
from comum import *  # noqa: F401,F403,E402

C1 = "1 · Identificação"
C2 = "2 · Medidas e pesos"

GRUPO = 'select[name="f.group"]'

cenas = [
    abertura("m3-a0-abertura", "Cadastro", "Identificação e medidas", 3, [
        'Neste módulo, você completa os dois primeiros blocos do cadastro: a identificação do produto e as medidas e pesos.',
    ]),

    # ------------------------------------------------------------- 1 · Identificação
    capitulo("m3-c1-cartao", C1, 1, 2, "Identificação", "Descrições, marca, grupo e linha",
             "Para começar: quem é o produto."),
    tela("m3-c1-identificacao", C1, "cad-s1", inicio=PRODUTO, salvar="cad-s1b", tarefa="Completar a identificação", passos=[
        mostrar("p1", 'O primeiro bloco é a Identificação. O código Wellmix e o código do Sankhya não se digitam: o Sankhya gera os dois quando o produto é incluído.',
                '[data-registration-field="supplierRef"]', rotulo="Gerado pelo Sankhya",
                destaques=[{"alvo": '[data-registration-field="sankhyaCode"]', "rotulo": "CODPROD", "em": {"em": "Sankhya"}}]),
        mostrar("p2", 'O código do item na fábrica, o SKU, já veio do book.', campo("factoryCode"), rotulo="SKU da fábrica"),
        digitar("p3", 'A descrição veio do book, em inglês. Escreva a descrição em português: "Pote de vidro 1,5 L com tampa".',
                campo("descrPt"), "Pote de vidro 1,5 L com tampa", rotulo="Descrição (português)", resumo="Escreva a descrição em português",
                acao_em={"apos": "português"}),
        digitar("p4", 'A descrição B2C é o texto de venda. Por exemplo: "Pote de vidro de 1,5 litro com tampa preta".',
                'textarea[name="f.descrSale"]', "Pote de vidro de 1,5 litro com tampa preta.", rotulo="Descrição B2C",
                resumo="Escreva a descrição B2C", acao_em={"apos": "exemplo"}),
        mostrar("p5", 'A marca já veio do produto semelhante.', busca("Marca"), rotulo="Marca"),
        digitar("p6", 'A Marca Wellmix é uma lista do Sankhya com busca. Digite o começo do nome.', busca("Marca Wellmix"), "well",
                rotulo="Marca Wellmix", resumo="Digite o começo da Marca Wellmix", acao_em={"apos": "busca"}),
        clicar("p7", 'E escolha "WELLMIX".', opcao("WELLMIX"), rotulo="WELLMIX", resumo="Escolha na lista"),
        mostrar("p8", 'O Grupo é obrigatório. Em produção, você escolhe na lista de grupos do Sankhya. Aqui, no ambiente de treino, essa lista não está disponível, e a tela avisa em vermelho: escolha a linha do portal, e o grupo dela vai ao Sankhya.',
                '[data-registration-field="group"]', rotulo="Grupo"),
        escolher("p9", 'Escolha "Utilidades domésticas".', GRUPO, "Utilidades domésticas (sem grupo do Sankhya)", rotulo="Grupo",
                 resumo='Escolha o Grupo "Utilidades domésticas"'),
        digitar("p10", 'O Cód. linha também é uma lista do Sankhya. Digite "vid"...', busca("Cód. linha"), "vid", rotulo="Cód. linha",
                resumo="Busque o Cód. linha", acao_em={"apos": "Digite"}),
        clicar("p11", '... e escolha "104 - VIDROS".', opcao("104 - VIDROS"), rotulo="104 - VIDROS", resumo="Escolha na lista"),
        digitar("p12", 'Na Sazonalidade, digite "ano"...', busca("Sazonalidade"), "ano", rotulo="Sazonalidade",
                resumo="Busque a Sazonalidade", acao_em={"apos": "digite"}),
        clicar("p13", '... e escolha "ANO TODO".', opcao("ANO TODO"), rotulo="ANO TODO", resumo="Escolha na lista"),
        mostrar("p14", 'Hotsell e Combate são Sim ou Não. Para este pote, ficam em Não.', 'select[name="f.hotsell"]',
                rotulo="Hotsell", destaques=[{"alvo": 'select[name="f.combat"]', "rotulo": "Combate", "em": {"em": "Combate"}}]),
        clicar("p15", 'Grave o que fez: "Gravar rascunho", na barra de baixo.', GRAVAR, rotulo="Gravar rascunho", rotulo_lado="esquerda",
               resumo='Clique em "Gravar rascunho"', espera=RASCUNHO),
        mostrar("p16", 'O portal confirma: "Rascunho gravado."', AVISOS, foco=False, pausa=0.6),
    ]),
    sua_vez("m3-c1-suavez", C1, "A identificação", [
        'Escreva a descrição em português e a descrição B2C',
        'Confira a marca e escolha a Marca Wellmix',
        'Escolha o Grupo e o Cód. linha',
        'Escolha a Sazonalidade e clique em "Gravar rascunho"',
    ], "Agora é com você: pause o vídeo e complete a identificação de um produto."),

    # ---------------------------------------------------------- 2 · Medidas e pesos
    capitulo("m3-c2-cartao", C2, 2, 2, "Medidas e pesos", "A peça, a caixa master e a caixa inner",
             "Agora, as medidas. Todas em metros, e os pesos em quilos."),
    tela("m3-c2-medidas", C2, "cad-s1b", inicio=PRODUTO, salvar="cad-s2", tarefa="Completar as medidas e gravar o rascunho", passos=[
        mostrar("p1", 'No bloco Medidas e pesos, as medidas da peça e os pesos vieram da ficha do item, no book.',
                campo("height"), rotulo="Altura da peça",
                destaques=[{"alvo": campo("grossWeight"), "rotulo": "Peso bruto", "em": {"em": "pesos"}}]),
        mostrar("p2", 'As peças por caixa master e por caixa inner também vieram do book. E as medidas da master, do produto semelhante.',
                campo("masterQty"), rotulo="Peças por master",
                destaques=[{"alvo": campo("masterDepth"), "rotulo": "Medidas da master", "em": {"em": "medidas"}}]),
        mostrar("p3", 'Faltam as medidas da caixa inner. Como o produto tem inner, elas ficam obrigatórias, em vermelho.',
                campo("innerHeight"), rotulo="Altura da inner"),
        digitar("p4", 'Digite a altura da inner: zero vírgula vinte e sete.', campo("innerHeight"), "0,27", rotulo="Altura da inner",
                resumo="Digite a altura da inner", acao_em={"apos": "inner"}),
        digitar("p5", 'A largura: zero vírgula trinta e sete.', campo("innerWidth"), "0,37", rotulo="Largura da inner",
                resumo="Digite a largura da inner", acao_em={"apos": "largura"}),
        digitar("p6", 'E a profundidade: zero vírgula vinte e cinco.', campo("innerDepth"), "0,25", rotulo="Profundidade da inner",
                resumo="Digite a profundidade da inner", acao_em={"apos": "profundidade"}),
        clicar("p7", 'Para não perder o que fez, clique em "Gravar rascunho", na barra de baixo.', GRAVAR, rotulo="Gravar rascunho",
               rotulo_lado="esquerda", resumo='Clique em "Gravar rascunho"', espera=RASCUNHO),
        mostrar("p8", 'Pronto: "Rascunho gravado." Você pode voltar depois e continuar de onde parou.', AVISOS, foco=False, pausa=0.6),
    ]),
    sua_vez("m3-c2-suavez", C2, "Medidas e pesos", [
        'Confira as medidas e os pesos da peça',
        'Confira as peças e as medidas da caixa master',
        'Complete as medidas da caixa inner, em metros',
        'Clique em "Gravar rascunho"',
    ], "Agora é com você: pause o vídeo, complete as medidas e grave o rascunho."),

    encerramento("m3-z9-resumo", "Identificação e medidas completas", "Descrições, listas do Sankhya, medidas e o rascunho.", [
        'Resumindo: na identificação, você escreve as descrições e escolhe a marca, o grupo, a linha e a sazonalidade nas listas. Nas medidas, confere o que veio do book e completa o que falta, em metros. E grava o rascunho.',
        'Responda ao quiz. No próximo módulo, as características, as certificações, a embalagem e o fiscal.',
    ]),
]

I, M = "m3-c1-identificacao", "m3-c2-medidas"
perguntas = [
    cenario("q1", "Códigos do Sankhya", (I, "p1"),
            'O "Código Wellmix" e o "Código Sankhya (CODPROD)" estão vazios. O que fazer?',
            ['Inventar um código', 'Nada: o Sankhya gera os dois quando o produto é incluído', 'Copiar o código da fábrica', 'Pedir ao fornecedor'], 1,
            'Esses códigos não se digitam: o Sankhya gera na inclusão.'),
    cenario("q2", "Descrição em português", (I, "p3"),
            'A descrição veio do book em inglês. O que você faz no campo "Descrição (português)"?',
            ['Deixa em inglês', 'Escreve a descrição em português', 'Apaga', 'Copia o código'], 1,
            'A descrição em português é obrigatória: escreva o nome do produto em português.'),
    cenario("q3", "Descrição B2C", (I, "p4"),
            'O que vai na "Descrição B2C"?',
            ['O código do Sankhya', 'O texto de venda do produto', 'O nome do fornecedor', 'O NCM'], 1,
            'A Descrição B2C é o texto de venda.'),
    ordenar("q4", "Listas com busca", (I, "p10"),
            'Ponha em ordem como se preenche um campo de lista do Sankhya, como o Cód. linha.',
            ['Clicar no campo', 'Digitar o começo do nome', 'Escolher a opção certa na lista'],
            'Digite parte do nome e escolha na lista.'),
    cenario("q5", "Sem a lista de grupos", (I, "p8"),
            'A tela avisa "Sem a lista de grupos do Sankhya agora". O que fazer?',
            ['Deixar o Grupo em branco', 'Escolher a linha do portal: o grupo dela vai ao Sankhya', 'Desistir do cadastro', 'Escrever o grupo nas Observações'], 1,
            'Sem a lista do Sankhya, escolha a linha do portal, e o grupo dela vai ao Sankhya.'),
    cenario("q6", "De onde vêm as medidas", (M, "p1"),
            'As medidas e os pesos da peça já estão preenchidos. De onde vieram?',
            ['Do Sankhya', 'Da ficha do item, no book', 'Do cliente', 'De um cálculo do portal'], 1,
            'As medidas e os pesos da peça vêm da ficha do item, no book.'),
    cenario("q7", "A caixa inner", (M, "p3"),
            'Por que as medidas da caixa inner ficaram obrigatórias?',
            ['Porque toda caixa é obrigatória', 'Porque o produto tem peças por caixa inner', 'Porque o fornecedor pediu', 'Porque o Grupo pede'], 1,
            'As medidas da inner só são obrigatórias quando o produto tem inner.'),
    clique("q8", "Gravar", (M, "p7"),
           'Você completou as medidas e quer continuar depois. Clique no botão que guarda o que fez.',
           '"Gravar rascunho" guarda tudo sem cadastrar o produto.'),
]

MODULO = {"modulo": {"id": 3, "titulo": "Identificação e medidas"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
