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
        escolher("p9", 'Escolha "Utilidades domésticas". O Cód. linha não fica mais aqui: ele vem da Linha de produto, escolhida na capa do book.', GRUPO, "Utilidades domésticas (sem grupo do Sankhya)", rotulo="Grupo",
                 resumo='Escolha o Grupo "Utilidades domésticas"'),
        digitar("p12", 'Na Sazonalidade, digite "ano"...', busca("Sazonalidade"), "ano", rotulo="Sazonalidade",
                resumo="Busque a Sazonalidade", acao_em={"apos": "digite"}),
        clicar("p13", '... e escolha "ANO TODO".', opcao("ANO TODO"), rotulo="ANO TODO", resumo="Escolha na lista"),
        mostrar("p14", 'Hotsell e Combate são Sim ou Não. Para este pote, ficam em Não.', 'select[name="f.hotsell"]',
                rotulo="Hotsell", destaques=[{"alvo": 'select[name="f.combat"]', "rotulo": "Combate", "em": {"em": "Combate"}}]),
        mostrar("p14b", 'Repare na barra de baixo: o formulário grava sozinho a cada pausa, e mostra "Salvo automaticamente". Pode sair e voltar: o que você digitou continua aqui.',
                {"texto": "Salvo automaticamente", "exato": False}, rotulo="Salvo automaticamente", rotulo_lado="acima"),
        clicar("p15", 'Para gravar na hora, use "Gravar rascunho", na mesma barra.', GRAVAR, rotulo="Gravar rascunho", rotulo_lado="esquerda",
               resumo='Clique em "Gravar rascunho"', espera=RASCUNHO),
        mostrar("p16", 'O portal confirma: "Rascunho gravado."', AVISOS, foco=False, pausa=0.6),
    ]),
    sua_vez("m3-c1-suavez", C1, "A identificação", [
        'Escreva a descrição em português e a descrição B2C',
        'Confira a marca e escolha a Marca Wellmix',
        'Escolha o Grupo e a Sazonalidade',
        'Escolha a Sazonalidade; o formulário grava sozinho',
    ], "Agora é com você: pause o vídeo e complete a identificação de um produto."),

    # ---------------------------------------------------------- 2 · Medidas e pesos
    capitulo("m3-c2-cartao", C2, 2, 2, "Medidas e pesos", "A peça, as peças por caixa e a embalagem",
             "Agora, as medidas. Todas em metros, e os pesos em quilos."),
    tela("m3-c2-medidas", C2, "cad-s1b", inicio=PRODUTO, salvar="cad-s2", tarefa="Conferir as medidas e a embalagem", passos=[
        mostrar("p1", 'No bloco Medidas e pesos, a altura, a largura e a profundidade da peça, e os pesos, vieram da ficha do item, no book.',
                campo("height"), rotulo="Altura da peça",
                destaques=[{"alvo": campo("grossWeight"), "rotulo": "Peso bruto", "em": {"em": "pesos"}}]),
        mostrar("p2", 'As três medidas da peça são obrigatórias: com elas, o portal calcula o M3 que o Sankhya pede. Não há campo de M3 para digitar.',
                campo("depth"), rotulo="Profundidade da peça"),
        mostrar("p3", 'As peças por caixa master e por caixa inner também vieram do book.',
                campo("masterQty"), rotulo="Peças por master",
                destaques=[{"alvo": campo("innerQty"), "rotulo": "Peças por inner", "em": {"em": "inner"}}]),
        mostrar("p4", 'As medidas das caixas, a master e a inner, e as da embalagem não ficam neste cadastro: o fornecedor informa no relatório de inspeção, e a Wellmix valida.',
                campo("masterQty"), foco=False),
        mostrar("p5", 'Logo abaixo, o bloco Embalagem. O tipo de embalagem e as peças na embalagem vieram da Seleção de itens; as peças no display também, quando o produto tem display.',
                campo("piecesPerPackage"), rotulo="Peças na embalagem",
                destaques=[{"alvo": {"texto": "2 - COLOR BOX", "exato": False}, "rotulo": "Tipo de embalagem", "em": {"em": "tipo"}}]),
        mostrar("p6", 'E os DUN-14 da caixa master e da inner não se digitam: o Sankhya gera, e o portal lê.',
                {"texto": "Lido do Sankhya: EAN_CX", "exato": False}, rotulo="DUN-14", pausa=0.6),
    ]),
    sua_vez("m3-c2-suavez", C2, "Medidas e pesos", [
        'Confira a altura, a largura e a profundidade da peça, em metros',
        'Confira os pesos e as peças por caixa master e inner',
        'No bloco Embalagem, confira o tipo e as peças na embalagem',
    ], "Agora é com você: pause o vídeo e confira as medidas e a embalagem."),

    encerramento("m3-z9-resumo", "Identificação e medidas completas", "Descrições, listas do Sankhya, medidas e o rascunho.", [
        'Resumindo: na identificação, você escreve as descrições e escolhe a marca, o grupo, a linha e a sazonalidade nas listas. Nas medidas, confere a peça e as peças por caixa; as caixas e a embalagem são medidas na inspeção. E o formulário grava sozinho.',
        'Responda ao quiz. No próximo módulo, as características, as certificações, a embalagem e o fiscal.',
    ]),
]

I, M = "m3-c1-identificacao", "m3-c2-medidas"
perguntas = [
    cenario("q10", "O Cód. linha", (I, "p9"),
            'Onde se escolhe o Cód. linha do produto?',
            ['No Cadastrar produto, no bloco Identificação', 'Na capa do book, na "Linha de produto": o cadastro leva a do book', 'Na Pre-order', 'Ninguém escolhe'], 1,
            'A Linha de produto é escolhida na capa do book, obrigatória para fechar, e o Cadastrar produto usa a dela.'),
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
    cenario("q4", "Listas com busca", (I, "p12"),
            "Num campo de lista do Sankhya, como a Sazonalidade, como você acha a opção certa?",
            ["Digitando o nome inteiro e apertando Enter", "Clicando no campo, digitando o começo do nome e escolhendo na lista", "Colando o código do Sankhya no campo", "Pedindo ao GP que preencha"],
            1,
            'Digite parte do nome e escolha na lista.'),
    cenario("q5", "Sem a lista de grupos", (I, "p8"),
            'A tela avisa "Sem a lista de grupos do Sankhya agora". O que fazer?',
            ['Deixar o Grupo em branco', 'Escolher a linha do portal: o grupo dela vai ao Sankhya', 'Desistir do cadastro', 'Escrever o grupo nas Observações'], 1,
            'Sem a lista do Sankhya, escolha a linha do portal, e o grupo dela vai ao Sankhya.'),
    cenario("q6", "De onde vêm as medidas", (M, "p1"),
            'As medidas e os pesos da peça já estão preenchidos. De onde vieram?',
            ['Do Sankhya', 'Da ficha do item, no book', 'Do cliente', 'De um cálculo do portal'], 1,
            'As medidas e os pesos da peça vêm da ficha do item, no book.'),
    cenario("q7", "As medidas das caixas", (M, "p4"),
            'Onde entram as medidas da caixa master, da inner e da embalagem?',
            ['Aqui, no cadastro', 'No relatório de inspeção: o fornecedor informa e a Wellmix valida', 'No book', 'Ninguém informa'], 1,
            'As caixas e a embalagem são medidas na inspeção; no cadastro, só a peça e as peças por caixa.'),
    cenario("q8", "O M3", (M, "p2"),
            'O Sankhya pede o M3 do produto. Como ele é preenchido?',
            ['Você digita o M3', 'O portal calcula pela altura, largura e profundidade da peça', 'O fornecedor manda', 'Vem da caixa master'], 1,
            'Com as três medidas da peça, o portal calcula o M3; não há campo para digitar.'),
    cenario("q9", "DUN-14", (M, "p6"),
            'O DUN-14 da caixa master está em branco. O que você faz?',
            ['Digita o código da caixa', 'Nada: o Sankhya gera, e o portal lê', 'Pede ao fornecedor', 'Copia o EAN da peça'], 1,
            'Os DUN-14 das caixas são gerados pelo Sankhya e só lidos pelo portal.'),
]

MODULO = {"modulo": {"id": 3, "titulo": "Identificação e medidas"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
