# Fornecedor · Módulo 17 · Compra programada
# Parte do antigo módulo (trilha de 12 módulos, até 10/12/2026), separado para dar mais ênfase.
from roteiro_util import *  # noqa: F401,F403

C1 = '1 · Compra programada: a solicitação'
C2 = '2 · Pedido pai e pedidos filhos'
FORM = "form:has([data-supplier-answer-submit]) "
K = "#container-origin-step-"
ABRIR_1 = abrir_na_linha("Solicitação nº 1")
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

    # --------------------------------------- 1 · Compra programada: a solicitação
    capitulo("m17-c1-cartao", C1, 1, 2, "Compra programada", "Uma negociação, várias programações",
             "Agora: a compra programada."),
    tela("m17-c1-solicitacao", C1, "f2-prog-solicitacao", tarefa="Ler a programação de compra na solicitação", passos=[
        mostrar("p1", 'Agora, outro exemplo, com outro produto: uma tigela. Na compra programada, a Wellmix divide a quantidade em várias programações, cada uma com a sua data. Você vê isso desde a solicitação.',
                linha("Solicitação nº 1")),
        clicar("p2", 'Na linha da solicitação, clique no ícone de abrir, à direita.', ABRIR_1, alvo_visual=linha("Solicitação nº 1"), 
               resumo='Em Pendências, clique no ícone de abrir na linha da solicitação', espera=NA_SOLICITACAO),
        mostrar("p3", 'A tabela é larga. A coluna "ETD" mostra a data de cada programação. Aqui são duas, separadas por uma barra.', "[data-supplier-table-rounds]", zoom=1.3),
        mostrar("p3b", 'E a coluna "Peças por programação" mostra as peças de cada uma: 1.800 e 1.800.', "[data-supplier-table-per-round]", zoom=1.3),
        clicar("p4", 'Para ver as datas, use o ícone "Abrir produto".', "[data-supplier-table-open]", rotulo="Abrir produto", rotulo_lado="acima",
               resumo='Clique no ícone "Abrir produto"', espera=VAI_PRODUTO, zoom=1.4),
        mostrar("p5", 'O quadro "Programação de compra" mostra cada programação: a data do pedido e as peças.', "[data-purchase-schedule]"),
        mostrar("p6", 'A sua resposta é uma só e vale para o total: o preço, o pedido mínimo e o prazo são os mesmos em todas as programações.',
                "[data-supplier-answer-form]", foco=False, pausa=0.6),
    ]),
    sua_vez("m17-c1-suavez", C1, "Ler a programação na solicitação", [
        'Em Pendências, clique no ícone de abrir na linha da solicitação',
        'Na tabela, veja "Programações" e "Peças por programação"',
        'Abra o produto e leia o quadro "Programação de compra"',
        "Responda uma vez só, para o total",
    ], "Sua vez. Pause o vídeo e leia a programação de compra de uma solicitação."),

    # ------------------------------------------- 2 · Pedido pai e pedidos filhos
    capitulo("m17-c2-cartao", C2, 2, 2, "Pedido pai e pedidos filhos", "O Die Cut uma vez só; um contrato por programação",
             "Por fim: o pedido pai e os pedidos filhos."),
    tela("m17-c2-pai", C2, "f2-prog-filhos", tarefa="Acompanhar o pedido pai e os pedidos filhos", passos=[
        mostrar("p1", 'Fechada a negociação, o pedido de compra nasce como pedido pai. Nele, o Die Cut é feito uma vez só. Na confirmação, cada programação vira um pedido filho. O filho de data futura fica em espera até o dia dele.',
                "main table tbody", foco=False),
        mostrar("p2", 'O pedido filho chega com as pendências que você já conhece, aqui do pedido número 2: a assinatura do contrato e, no passo "Contrato", o aceite do pedido de amostras.',
                "main table tbody", cursor=False),
        clicar("p3", 'Use o ícone de abrir da linha que leva à página do pedido.', sel("a[data-open-link]", dentro=LINHA_FILHO), alvo_visual=LINHA_FILHO,
               resumo='Em Pendências, clique no ícone de abrir numa linha do pedido filho',
               espera={"url": "/app/orders/[^/?#]+$", "seletor": "[data-order-round-of]", "rede": True}),
        mostrar("p4", 'No alto do pedido filho, a faixa mostra de onde ele vem: a primeira de duas programações do pedido pai.', "[data-order-round-of]"),
        clicar("p5", 'Para ver o pai, use o link "Abrir o pedido pai".', "[data-order-round-of] a", rotulo="Abrir o pedido pai #1", rotulo_lado="abaixo",
               resumo='Na faixa do alto, clique em "Abrir o pedido pai"', espera={"seletor": "[data-order-rounds]", "rede": True}),
        mostrar("p6", 'No pedido pai, o cartão "Programação de compra" lista os pedidos filhos. O número 2, da primeira programação, já começou. O número 3, da segunda, fica em espera até a data dele.',
                "[data-order-rounds]"),
        mostrar("p7", 'O pedido pai guarda o total, a negociação e as artes. O contrato, o sinal, a produção e o embarque acontecem em cada pedido filho, um por programação.',
                "[data-order-rounds]", pausa=0.6),
    ]),
    sua_vez("m17-c2-suavez", C2, "Pedido pai e pedidos filhos", [
        'Em Pendências, clique no ícone de abrir numa linha do pedido filho',
        "Veja na faixa do alto de qual programação ele é",
        'Clique em "Abrir o pedido pai"',
        'Leia o cartão "Programação de compra"',
    ], "Agora você. Pause o vídeo e abra o pedido pai a partir de um pedido filho."),

    encerramento("m17-z9-resumo", 'Compra programada', 'Uma negociação, um pedido pai e um pedido filho por programação.', [
        'Resumindo: na compra programada, você responde uma vez só, para o total. O pedido pai guarda o total, e cada programação vira um pedido filho.',
        'Com isso, você viu o caminho inteiro do pedido. Agora responda ao quiz deste módulo e, depois, ao quiz final.',
    ]),
]

perguntas = [
    cenario("q6", "Uma resposta para o total", ("m17-c1-solicitacao", "p6"),
            'A solicitação mostra duas programações de 1.800 peças. Quantas respostas você envia?',
            ['Duas: uma por programação', 'Uma só, que vale para o total', 'Nenhuma: a Wellmix responde', 'Uma por caixa'], 1,
            'A resposta é uma só. O preço, o pedido mínimo e o prazo valem para todas as programações.'),
    cenario("q7", "Onde ver as datas das programações", ("m17-c1-solicitacao", "p5"),
            'Você quer saber a data de cada programação. Onde olhar, na solicitação?',
            ['No sino de avisos', 'No quadro "Programação de compra", na tela do produto', 'Na Conta corrente', 'No Die Cut'], 1,
            'O quadro "Programação de compra" mostra cada programação, com a data do pedido e as peças.'),
    cenario("q8", "Die Cut na compra programada", ("m17-c2-pai", "p1"),
            'Numa compra com três programações, quantas vezes você faz o Die Cut?',
            ['Três: uma em cada pedido filho', 'Uma só, no pedido pai', 'Nenhuma', 'Uma por caixa'], 1,
            'O Die Cut é feito uma vez só, no pedido pai. Os filhos já nascem com ele feito.'),
    cenario("q9", "O que acontece em cada filho", ("m17-c2-pai", "p7"),
            'O pedido número 2 nasceu da primeira programação. O que acontece nele?',
            ['Nada: tudo fica no pedido pai', 'O contrato, o sinal, a produção e o embarque dessa programação', 'Só a negociação do preço', 'Só o Die Cut'], 1,
            'O pedido pai guarda o total, a negociação e as artes. Contrato, sinal, produção e embarque acontecem em cada pedido filho.'),
    clique("q10", "Voltar ao pedido pai", ("m17-c2-pai", "p5"),
           'Você está num pedido filho e quer ver todas as programações. Clique no lugar certo.',
           'O link "Abrir o pedido pai", na faixa do alto, leva ao cartão "Programação de compra".'),
    cenario("q11", "Pedido filho em espera", ("m17-c2-pai", "p6"),
            'No pedido pai, o pedido número 3 aparece em espera. O que isso quer dizer?',
            ['Que foi cancelado', 'Que é de uma programação com data futura e começa no dia dela', 'Que falta você assinar o pai', 'Que a Wellmix recusou o produto'], 1,
            'Os filhos nascem na confirmação. O de data futura fica em espera e começa na data da programação.'),
]

MODULO = {"modulo": {"id": 17, "titulo": 'Compra programada'}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
