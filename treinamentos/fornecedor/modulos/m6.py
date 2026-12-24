# Fornecedor · Módulo 6 · Pre-order de compra (antes, cotação de compra)
# A Wellmix cota um produto do catálogo dela com os fornecedores da família; o fornecedor
# responde com preço, termos e a ficha técnica; a Wellmix pode devolver com contraproposta e
# escolhe a vencedora. Dados: `_demo/e2e/caminho-cotacao.spec.ts` (pontos f2-m4-base,
# f2-m4-contra e f2-m4-vencedora). Telas de 02/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Responder à Pre-order de compra"
C2 = "2 · A contraproposta da Wellmix"
C3 = "3 · Quando você é o escolhido"

P = "prod-jarra"
LINHA = linha("Pre-order de compra nº 1")
ABRIR = abrir_na_linha("Pre-order de compra nº 1")
NA_COTACAO = {"url": "/app/purchase-quotes/[^/?#]+", "rede": True}
NO_PRODUTO = {"url": f"item={P}", "rede": True}
FICHA = lambda campo: f'[data-sheet-field="{P}.{campo}"]'  # noqa: E731

cenas = [
    abertura("m6-a0-abertura", "Fornecedor", "Pre-order de compra", 6, [
        'Além do book, a Wellmix cota produtos do catálogo dela com vários fornecedores ao mesmo tempo. Ela convida quem atende a família do produto.',
        'Aqui você aprende a responder a essa Pre-order, com o preço, os termos e a ficha técnica, e a lidar com a contraproposta.',
        'Esta parte do portal abre numa próxima fase do go-live. Quando ela abrir para você, funciona como mostramos aqui.',
    ]),

    # ---------------------------------------------- 1 · Responder à Pre-order de compra
    capitulo("m6-c1-cartao", C1, 1, 3, "Responder à Pre-order de compra", "Preço, termos e a ficha técnica do produto",
             "Primeiro: responder à Pre-order de compra."),
    tela("m6-c1-responder", C1, "f2-m4-base", salvar="f2-m4-s1", tarefa="Responder a uma Pre-order de compra", passos=[
        mostrar("p1", 'Quando a Wellmix convida você, chega a pendência "Pre-order de compra", com o produto, a quantidade e o prazo.', LINHA),
        clicar("p2", 'Na linha da Pre-order, clique no ícone de abrir, à direita.', ABRIR, alvo_visual=LINHA,
               resumo='Em Pendências, clique no ícone de abrir na linha da Pre-order de compra', espera=NA_COTACAO),
        mostrar("p3", 'A Pre-order lista os produtos que a Wellmix quer cotar. Aqui, um só: a jarra de vidro de um litro e meio, duas mil e quatrocentas unidades.',
                f"[data-quote-product-row={P}]"),
        clicar("p4", 'Clique no nome do produto para abrir a resposta dele.', f"[data-quote-product-open={P}]", rotulo="Abrir o produto",
               rotulo_lado="direita", resumo="Clique no nome do produto", espera=NO_PRODUTO),
        mostrar("p5", 'No alto, o prazo para responder. À direita, a conversa com a Wellmix sobre este produto.', texto("Faltam"), foco=False),
        mostrar("p6", 'Como você nunca vendeu este produto à Wellmix, ela pede os dados técnicos completos. É o aviso amarelo.',
                texto("Atualização da ficha do produto")),
        escolher("p7", 'Comece pela moeda. Aqui, dólar.', f"[data-quote-currency={P}]", "USD", rotulo="Moeda", rotulo_lado="acima",
                 resumo='Em "Moeda", escolha a moeda do preço'),
        digitar("p8", 'Em "Preço unitário", digite só os números, sem vírgula: dois, um, oito vira dois dólares e dezoito centavos.',
                f"[data-quote-price={P}]", "218", rotulo="Preço unitário", rotulo_lado="acima", resumo="Digite o preço unitário, só os números"),
        mostrar("p9", 'Em "Termos comerciais", a modalidade de entrega já vem como FOB. Mude só se for outra.', "[data-quote-incoterm]",
                rotulo="Incoterm", rotulo_lado="acima"),
        digitar("p10", 'Informe o prazo de produção, em dias.', "[data-quote-lead]", "35", rotulo="Prazo de produção", rotulo_lado="acima",
                resumo="Digite o prazo de produção, em dias"),
        digitar("p11", 'O pedido mínimo, em peças.', "[data-quote-moq]", "1200", rotulo="Pedido mínimo", rotulo_lado="acima",
                resumo="Digite o pedido mínimo, em peças"),
        digitar("p12", 'E o porto de embarque. Se embarca por mais de um, use "Adicionar porto".', "[data-quote-port]", "Shenzhen",
                rotulo="Porto de embarque", rotulo_lado="acima", resumo="Digite o porto de embarque"),
        digitar("p13", 'Agora a ficha técnica: o produto e a embalagem que você vai fornecer. Primeiro, o código do produto na sua fábrica.',
                FICHA("factoryItemCode"), "SZ-JR15", rotulo="Código na fábrica", rotulo_lado="acima", resumo="Digite o código na fábrica"),
        digitar("p14", 'Quantas peças vão em cada caixa master.', FICHA("masterBoxQty"), "24", rotulo="Peças por caixa master",
                rotulo_lado="acima", resumo="Digite as peças por caixa master"),
        digitar("p15", 'O peso líquido de uma peça, em quilos.', FICHA("netWeightKg"), "0,45", rotulo="Peso líquido por peça (kg)",
                rotulo_lado="acima", resumo="Digite o peso líquido por peça"),
        digitar("p16", 'E o peso bruto da caixa master cheia.', FICHA("grossWeightBoxKg"), "12,5", rotulo="Peso bruto da caixa master (kg)",
                rotulo_lado="acima", resumo="Digite o peso bruto da caixa master"),
        digitar("p17", 'As medidas da caixa master, em centímetros: comprimento,', FICHA("boxLengthCm"), "60", rotulo="Comprimento (cm)",
                rotulo_lado="acima", resumo="Digite o comprimento da caixa"),
        digitar("p18", 'largura', FICHA("boxWidthCm"), "40", rotulo="Largura (cm)", rotulo_lado="acima", resumo="Digite a largura da caixa"),
        digitar("p19", 'e altura.', FICHA("boxHeightCm"), "35", rotulo="Altura (cm)", rotulo_lado="acima", resumo="Digite a altura da caixa"),
        digitar("p20", 'O material vem de uma lista. Digite o começo do nome,', FICHA("material"), "Vidro", rotulo="Material",
                rotulo_lado="acima", resumo="Digite o material"),
        clicar("p21", 'e escolha o material na lista.', "[data-material-option=mat-vidro]", rotulo="Vidro", rotulo_lado="direita",
               resumo="Escolha o material na lista"),
        clicar("p23", 'O que você digita fica guardado sozinho até o envio. Confira tudo e clique em "Enviar a Pre-order". Se você não tem o produto, o caminho é "Não vou cotar".',
               "[data-quote-submit]", rotulo="Enviar a Pre-order", rotulo_lado="acima", resumo='Clique em "Enviar a Pre-order"',
               espera={"url": "answered=1", "rede": True}),
        mostrar("p24", 'Pronto: resposta enviada. Agora é a vez da Wellmix comparar as respostas dos fornecedores.', "main", foco=False, pausa=0.6),
    ]),
    sua_vez("m6-c1-suavez", C1, "Responder a uma Pre-order de compra", [
        'Em Pendências, abra a Pre-order de compra',
        'Clique no nome do produto',
        'Escolha a moeda e digite o preço, só os números',
        'Preencha prazo de produção, pedido mínimo e porto',
        'Preencha a ficha técnica e escolha o material na lista',
        'Clique em "Enviar a Pre-order"',
    ], "Sua vez. Pause o vídeo e responda a uma Pre-order de compra."),

    # ---------------------------------------------- 2 · A contraproposta da Wellmix
    capitulo("m6-c2-cartao", C2, 2, 3, "A contraproposta da Wellmix", "Ler, ajustar e enviar de novo",
             "Agora: a contraproposta da Wellmix."),
    tela("m6-c2-contra", C2, "f2-m4-contra", tarefa="Responder à contraproposta de uma Pre-order de compra", passos=[
        mostrar("p1", 'A Wellmix pode devolver a sua resposta com outro preço. A Pre-order volta para as suas pendências.', LINHA),
        clicar("p2", 'Abra a Pre-order pelo ícone de abrir.', ABRIR, alvo_visual=LINHA, resumo="Abra a Pre-order de compra", espera=NA_COTACAO),
        mostrar("p3", 'No alto, o quadro "Negociação com a Wellmix" mostra a contraproposta: o preço que ela propõe e o comentário dela.',
                "[data-quote-negotiation]"),
        clicar("p4", 'Para responder, abra o produto.', f"[data-quote-product-open={P}]", rotulo="Abrir o produto", rotulo_lado="direita",
               resumo="Clique no nome do produto", espera=NO_PRODUTO),
        digitar("p5", 'Se aceita, ajuste o preço. Aqui, dois dólares e cinco centavos: dois, zero, cinco.', f"[data-quote-price={P}]", "205",
                rotulo="Preço unitário", rotulo_lado="acima", resumo="Ajuste o preço unitário"),
        clicar("p6", 'E envie de novo, em "Enviar a Pre-order".', "[data-quote-submit]", rotulo="Enviar a Pre-order", rotulo_lado="acima",
               resumo='Clique em "Enviar a Pre-order"', espera={"url": "answered=1", "rede": True}),
        mostrar("p7", 'A nova resposta vai para a Wellmix. Você só vê a sua resposta: os outros fornecedores nunca aparecem para você.', "main",
                foco=False, pausa=0.6),
    ]),
    sua_vez("m6-c2-suavez", C2, "Responder à contraproposta", [
        'Abra a Pre-order de compra pelas Pendências',
        'Leia a contraproposta no quadro "Negociação com a Wellmix"',
        'Abra o produto e ajuste o preço',
        'Clique em "Enviar a Pre-order"',
    ], "Agora você. Pause e responda a uma contraproposta."),

    # ---------------------------------------------- 3 · Quando você é o escolhido
    capitulo("m6-c3-cartao", C3, 3, 3, "Quando você é o escolhido", "A Pre-order vira a negociação do produto",
             "Por fim: quando a sua resposta vence."),
    tela("m6-c3-vencedora", C3, "f2-m4-vencedora", tarefa="Ver a Pre-order escolhida", passos=[
        clicar("p1", 'Quando a Wellmix escolhe a sua resposta, chega o aviso no sino. O número do sino se atualiza sozinho.', "header a[href='/app/notifications']",
               rotulo="Avisos", rotulo_lado="esquerda", resumo="Clique no sino", espera={"url": "/app/notifications", "rede": True}),
        mostrar("p2", 'O aviso diz: a sua Pre-order foi a escolhida.', texto("foi a escolhida"), foco=False),
        mostrar("p3", 'A partir daqui, o produto segue como uma solicitação ao fornecedor, igual à do book: a mesma tabela, a amostragem quando a Wellmix pedir, e depois o pedido de compra.',
                "main", foco=False, pausa=0.6),
    ]),
    encerramento("m6-z9-resumo", "Pre-order de compra respondida", "Preço, termos, ficha técnica e a contraproposta.", [
        'Resumindo: a Pre-order de compra chega pelas pendências. Você abre o produto, informa o preço, os termos e a ficha técnica, e envia.',
        'Se a Wellmix devolver com contraproposta, ajuste e envie de novo. Agora responda ao quiz deste módulo.',
    ]),
]

R = "m6-c1-responder"
CT = "m6-c2-contra"
perguntas = [
    cenario("q1", "De onde vem a Pre-order de compra", (R, "p1"),
            'Chegou uma "Pre-order de compra" para um produto que você nunca vendeu à Wellmix. Por que ela chegou para você?',
            ['Porque você mandou um book com esse produto', 'Porque você atende a família desse produto, e a Wellmix convida quem atende',
             'Porque outro fornecedor desistiu', 'Por engano'], 1,
            'A Wellmix cota o produto com os fornecedores da família dele. Por isso a Pre-order chega mesmo sem book.'),
    cenario("q2", "Digitar o preço", (R, "p8"),
            'O preço é USD 2,18 por peça. O que você digita em "Preço unitário"?',
            ['2.18', '218', '2,18 USD', '0218'], 1,
            'Digite só os números: 218 vira 2,18. A moeda fica no campo ao lado.'),
    cenario("q3", "Ficha técnica", (R, "p6"),
            'Por que a Pre-order pede a ficha técnica completa deste produto?',
            ['Porque é obrigatório em toda Pre-order', 'Porque você nunca vendeu este produto à Wellmix',
             'Porque a Wellmix perdeu a ficha', 'Porque o produto é novo no mundo'], 1,
            'Para quem nunca vendeu o produto, a ficha vem em branco e é preenchida inteira. Quem já vendeu só confere e corrige.'),
    clique("q4", "Escolher o material", (R, "p21"),
           'Você digitou "Vidro" no material. Clique onde se escolhe o material certo.',
           'O material vem de uma lista: depois de digitar o começo, escolha a opção da lista.'),
    clique("q5", "Enviar a resposta", (R, "p23"),
           'A resposta está completa. Clique no lugar certo para enviar.',
           '"Enviar a Pre-order" manda a resposta para a Wellmix.'),
    cenario("q6", "Sem o produto", (R, "p23"),
            'A Wellmix convidou você, mas a sua fábrica não faz esse produto. O que fazer?',
            ['Ignorar até o prazo vencer', 'Usar "Não vou cotar"', 'Enviar com preço zero', 'Mandar mensagem e não fazer nada'], 1,
            '"Não vou cotar" avisa a Wellmix na hora, e a Pre-order sai das suas pendências.'),
    cenario("q7", "Contraproposta", (CT, "p3"),
            'A Wellmix devolveu a sua resposta com outro preço. Onde você lê a contraproposta?',
            ['No sino, só no aviso', 'No quadro "Negociação com a Wellmix", no alto da Pre-order', 'Na Conta corrente', 'No book'], 1,
            'O quadro "Negociação com a Wellmix" mostra o preço proposto e o comentário. Depois, ajuste o produto e envie de novo.'),
    ordenar("q8", "Ordem da resposta", (R, "p4"),
            'Ponha em ordem os passos para responder a uma Pre-order de compra.',
            ['Abrir a Pre-order pelas Pendências', 'Abrir o produto', 'Informar moeda, preço e termos', 'Preencher a ficha técnica',
             'Clicar em "Enviar a Pre-order"'],
            'Primeiro a Pre-order, depois o produto, o preço e os termos, a ficha técnica e o envio.'),
]

MODULO = {"modulo": {"id": 6, "titulo": "Pre-order de compra"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
