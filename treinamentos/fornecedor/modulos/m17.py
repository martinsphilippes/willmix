# Fornecedor · Módulo 17 · Compra programada
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
# Revisto em 29/12/2026: a coluna "ETD" da Pre-order virou "Prazo de entrega"; a entrega em espera
# sai a tempo do Prazo de entrega (docs/PURCHASE_SCHEDULE.md); a visão geral do Master control mudou.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Compra programada: a Pre-order'
C2 = '2 · Master control e pedidos filhos'
FORM = "form:has([data-supplier-answer-submit]) "
K = "#container-origin-step-"
ABRIR_1 = abrir_na_linha("Pre-order nº 1")
VAI_PRODUTO = {"url": "view=item", "rede": True}
NA_SOLICITACAO = {"url": "/app/supplier-requests/", "rede": True}


def enviar(chave: str) -> str:
    return f'{K}{chave} [data-import-submit="{chave}"]'


def feito(chave: str) -> dict:
    return {"seletor": f'{K}{chave}[data-import-status="submitted"]', "rede": True}


LINHA_FILHO = sel('main table tbody tr:has(a[data-open-link]:not([href*="purchase-order"]))', "Pedido #2")

cenas = [
    abertura("m17-a0-abertura", "Fornecedor", 'Compra programada', 17, [
        'Na compra programada, a Wellmix divide a quantidade em várias programações, cada uma com a sua data. Aqui você aprende a ler a programação na Pre-order e a acompanhar o pedido pai e os pedidos filhos.',
        'A Pre-order já está no portal. Os pedidos abrem numa próxima fase do go-live: quando abrirem para você, funcionam como mostramos aqui.',
    ]),

    # --------------------------------------- 1 · Compra programada: a Pre-order
    capitulo("m17-c1-cartao", C1, 1, 2, "Compra programada", "Uma negociação, várias programações",
             "Agora: a compra programada."),
    tela("m17-c1-solicitacao", C1, "f2-prog-solicitacao", tarefa="Ler a programação de compra na Pre-order", passos=[
        mostrar("p1", 'Agora, outro exemplo, com outro produto: uma tigela. Na compra programada, a Wellmix divide a quantidade em várias programações, cada uma com a sua data. Você vê isso desde a Pre-order.',
                linha("Pre-order nº 1")),
        clicar("p2", 'Na linha da Pre-order, clique no ícone de abrir, à direita.', ABRIR_1, alvo_visual=linha("Pre-order nº 1"), 
               resumo='Em Pendências, clique no ícone de abrir na linha da Pre-order', espera=NA_SOLICITACAO),
        mostrar("p3", 'A tabela é larga. A coluna "Prazo de entrega" mostra a data prometida de cada programação. Aqui são duas, separadas por uma barra.', "[data-supplier-table-rounds]", zoom=1.3),
        mostrar("p3b", 'E a coluna "Peças por programação" mostra as peças de cada uma: 1.800 e 1.800.', "[data-supplier-table-per-round]", zoom=1.3),
        clicar("p4", 'Para ver as datas, use o ícone "Abrir produto".', "[data-supplier-table-open]", rotulo="Abrir produto", rotulo_lado="acima",
               resumo='Clique no ícone "Abrir produto"', espera=VAI_PRODUTO, zoom=1.4),
        mostrar("p5", 'O quadro "Programação de compra" mostra cada programação: a data do pedido e as peças.', "[data-purchase-schedule]"),
        mostrar("p6", 'A sua resposta é uma só e vale para o total: o preço, o pedido mínimo e o prazo são os mesmos em todas as programações.',
                "[data-supplier-answer-form]", foco=False, pausa=0.6),
    ]),
    sua_vez("m17-c1-suavez", C1, "Ler a programação na Pre-order", [
        'Em Pendências, clique no ícone de abrir na linha da Pre-order',
        'Na tabela, veja "Programações" e "Peças por programação"',
        'Abra o produto e leia o quadro "Programação de compra"',
        "Responda uma vez só, para o total",
    ], "Sua vez. Pause o vídeo e leia a programação de compra de uma Pre-order."),

    # ------------------------------------------- 2 · Master control e pedidos filhos
    capitulo("m17-c2-cartao", C2, 2, 2, "Master control e pedidos filhos", "Uma entrega por programação, mais os pedidos de amostra",
             "Por fim: o pedido pai e os pedidos filhos."),
    tela("m17-c2-pai", C2, "f2-prog-filhos", inicio="/app/tasks", tarefa="Acompanhar o Master control e os pedidos filhos", passos=[
        clicar("p1", 'Fechada a negociação, a Wellmix cria o pedido. Para acompanhar, abra o grupo "Pedido" no menu.', sel("aside button", "Pedido"), rotulo="Pedido",
               resumo='No menu, abra "Pedido"', espera={"seletor": "aside a[href='/app/flow/order/orders']"}),
        clicar("p2", 'Clique em "Pedidos".', "aside a[href='/app/flow/order/orders']", rotulo="Pedidos", rotulo_lado="direita",
               resumo='Clique em "Pedidos"', espera={"url": "/app/flow/order/orders", "rede": True}),
        clicar("p3", 'E abra a aba "Todos os pedidos".', "[data-flow-tab='list']", rotulo="Todos os pedidos", rotulo_lado="abaixo",
               resumo='Abra a aba "Todos os pedidos"', espera={"url": "tab=list", "rede": True}),
        mostrar("p4", 'O pedido nasce como Master control, o pedido pai. Na linha dele, quantos pedidos filhos ele tem: sete.', "main table tbody tr", foco=False),
        clicar("p5", 'Clique em "7 entregas" para abrir os filhos embaixo do pai.', "[data-children-toggle]", rotulo="Pedidos filhos", rotulo_lado="direita",
               resumo="Abra os pedidos filhos do pai", espera={"seletor": "tr[data-child-row]"}),
        mostrar("p6", 'Os filhos: uma entrega por programação, e os cinco pedidos de amostra. A entrega de data futura fica em espera e sai a tempo de cumprir o Prazo de entrega dela.',
                "tr[data-child-row]", foco=False),
        clicar("p7", 'Abra o Master control pelo ícone no fim da linha dele.', "main table tbody tr:not([data-child-row]) a[data-all-orders-view]",
               rotulo="Abrir", rotulo_lado="esquerda", resumo="Abra o Master control pelo ícone", espera={"url": "/purchase-order", "rede": True}),
        mostrar("p7b", 'O Master control não tem contrato. O documento de cada pedido filho fica aqui, com o PDF e o Excel.',
                {"texto": "Documentos dos pedidos filhos", "exato": True, "acima": 2}, foco=False),
        clicar("p7c", 'Abra a Entrega 1 pelo número dela.', sel("main a", "Pedido #2"), rotulo="Pedido #2", rotulo_lado="direita",
               resumo="Abra a entrega pelo número", espera={"url": "/app/orders/[0-9a-f-]{36}$", "rede": True}),
        clicar("p8", 'No alto, a origem do pedido numa linha: o book, a Pre-order, o Master control e cada pedido filho. Clique no Master control.',
               sel("[data-order-origin] a", "Master control"), rotulo="Master control", rotulo_lado="abaixo", resumo="Na origem, clique no Master control",
               espera={"seletor": "[data-master-overview]", "rede": True}),
        mostrar("p9", 'A "Visão geral do Master control" soma os produtos, as programações, as amostras, as peças e o valor. Por produto, as peças de cada programação.',
                {"texto": "Visão geral do Master control", "exato": True, "acima": 2}, foco=False),
        mostrar("p10", 'Em "Pedidos filhos", cada um com a situação. O contrato, o sinal, a produção e o embarque acontecem em cada filho; o Master control guarda o total, a negociação, a embalagem e as artes.',
                {"texto": "Pedidos filhos", "exato": True, "acima": 2}, pausa=0.6),
    ]),
    sua_vez("m17-c2-suavez", C2, "Master control e pedidos filhos", [
        'No menu, em "Pedido", clique em "Pedidos" e abra "Todos os pedidos"',
        'Abra os pedidos filhos embaixo do pai',
        'Abra o Master control e, pela origem do pedido, a página dele',
        'Leia a "Visão geral do Master control" e os "Pedidos filhos"',
    ], "Agora você. Pause o vídeo e abra o Master control de um pedido."),

    encerramento("m17-z9-resumo", 'Compra programada', 'Uma negociação, um pedido pai e um pedido filho por programação.', [
        'Resumindo: na compra programada, você responde uma vez só, para o total. O Master control guarda o total, e cada programação vira um pedido filho, além dos cinco pedidos de amostra.',
        'Com isso, você viu o caminho inteiro do pedido. Agora responda ao quiz deste módulo e, depois, ao quiz final.',
    ]),
]

perguntas = [
    cenario("q6", "Uma resposta para o total", ("m17-c1-solicitacao", "p6"),
            'A Pre-order mostra duas programações de 1.800 peças. Quantas respostas você envia?',
            ['Duas: uma por programação', 'Uma só, que vale para o total', 'Nenhuma: a Wellmix responde', 'Uma por caixa'], 1,
            'A resposta é uma só. O preço, o pedido mínimo e o prazo valem para todas as programações.'),
    cenario("q7", "Onde ver as datas das programações", ("m17-c1-solicitacao", "p5"),
            'Você quer saber a data de cada programação. Onde olhar, na Pre-order?',
            ['No sino de avisos', 'No quadro "Programação de compra", na tela do produto', 'Na Conta corrente', 'Na Embalagem'], 1,
            'O quadro "Programação de compra" mostra cada programação, com a data do pedido e as peças.'),
    cenario("q8", "A embalagem na compra programada", ("m17-c2-pai", "p10"),
            'Numa compra com três programações, quantas vezes você envia a embalagem (faca, foto em alta e prazo)?',
            ['Três: uma em cada pedido filho', 'Uma só, no Master control', 'Nenhuma', 'Uma por caixa'], 1,
            'A Embalagem é feita uma vez só, no Master control.'),
    cenario("q9", "O que acontece em cada filho", ("m17-c2-pai", "p10"),
            'A Entrega 1 é um pedido filho. O que acontece nela?',
            ['Nada: tudo fica no pedido pai', 'O contrato, o sinal, a produção e o embarque dessa programação', 'Só a negociação do preço', 'Só a embalagem'], 1,
            'O Master control guarda o total, a negociação, a embalagem e as artes. Contrato, sinal, produção e embarque acontecem em cada filho.'),
    clique("q10", "Ver os pedidos filhos", ("m17-c2-pai", "p5"),
           'Na aba "Todos os pedidos", você quer ver os filhos de um pedido. Clique no lugar certo.',
           'O botão com o número de entregas, na linha do pai, abre os filhos embaixo dele.'),
    cenario("q11", "Pedido filho em espera", ("m17-c2-pai", "p6"),
            'A Entrega 2 aparece "Em espera". O que isso quer dizer?',
            ['Que foi cancelada', 'Que é de uma programação com data futura e sai a tempo de cumprir o Prazo de entrega dela', 'Que falta você assinar o pai', 'Que a Wellmix recusou o produto'], 1,
            'Os filhos nascem com o pedido. O de data futura fica em espera e sai da espera a tempo do Prazo de entrega.'),
]

MODULO = {"modulo": {"id": 17, "titulo": 'Compra programada'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
