# Equipe · Módulo 2 · Overview do Backlog
# A tela `/app/flow/new-product` ("Backlog" → "Overview"): os números do bloco, a linha do tempo
# geral, os passos com as pendências e a tabela dos books e solicitações, que abre a linha do
# tempo de cada um. Dados: `_demo/e2e/caminho-equipe.spec.ts` (ponto eq-m9-base). Telas de 16/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · O Backlog numa tela só"

BACKLOG = sel("aside button", "Backlog")
OVERVIEW = "aside a[href='/app/flow/new-product']"


cenas = [
    abertura("m2-a0-abertura", "Equipe Wellmix", "Overview do Backlog", 2, [
        'O Backlog é a primeira parte do caminho de uma compra: do book até o pedido.',
        'Neste módulo, você aprende a ver numa tela só onde está cada book e cada Pre-order, e o que está parado.',
    ]),
    capitulo("m2-c1-cartao", C1, 1, 1, "O Backlog numa tela só", "Números, linha do tempo, passos e a tabela",
             "Vamos ao Overview."),
    tela("m2-c1-overview", C1, "eq-m9-base", inicio="/app/tasks", tarefa="Ler o Overview do Backlog", passos=[
        clicar("p1", 'No menu, abra o grupo "Backlog".', BACKLOG, rotulo="Backlog", resumo='Abra o grupo "Backlog"',
               espera={"seletor": OVERVIEW}),
        clicar("p2", 'E clique em "Overview".', OVERVIEW, rotulo="Overview", rotulo_lado="direita", resumo='Clique em "Overview"',
               espera={"url": "/app/flow/new-product", "rede": True}),
        mostrar("p3", 'No alto, os números do bloco: quantos books e solicitações estão no Backlog, quantos atrasados, a completude média e as pendências.',
                {"texto": "Atrasados no bloco", "exato": False, "acima": 2}, foco=False),
        mostrar("p4", 'A "Linha do tempo geral" mostra os quatro blocos do caminho: Backlog, Pedido, Produção e Entrega, cada um com quantos estão nele e a completude.',
                "[data-flow-general-block='new-product']", alvo_visual={"texto": "Linha do tempo geral", "acima": 2}),
        mostrar("p5", 'Abaixo, os passos do Backlog: Books, Seleção de itens, Pre-order e Cadastrar produto, com quantos estão em cada passo e as pendências.',
                "[data-flow-timeline-step='books']", alvo_visual={"seletor": "[data-flow-timeline-all]", "acima": 2}, foco=False),
        clicar("p6", 'Para filtrar a tabela, clique num passo. Aqui, "Pre-order", com três pendências.', "[data-flow-timeline-step='negotiations']",
               rotulo="Pre-order", rotulo_lado="direita", resumo="Clique num passo para filtrar",
               espera={"url": "step=negotiations", "rede": True}),
        mostrar("p7", 'A tabela mostra só a solicitação número 1: o fornecedor, o passo, a situação, o tempo dela no passo, o atraso e a completude.',
                "main table tbody tr", zoom=1.2),
        clicar("p8", 'Clique no número para abrir a linha do tempo dela.', "[data-flow-entity-open]", rotulo="Solicitação nº 1",
               rotulo_lado="direita", resumo="Clique no número da solicitação",
               espera={"url": "/app/supplier-requests/", "rede": True}),
        mostrar("p9", 'A linha do tempo de cada Pre-order e de cada book mostra os passos, com a completude: aqui, o item já saiu do book e da seleção, e falta a Wellmix decidir os três itens da Pre-order.',
                {"texto": "Linha do tempo", "acima": 3}, foco=False, pausa=0.6),
    ]),
    encerramento("m2-z9-resumo", "Overview do Backlog", "Números, linha do tempo, passos e a tabela.", [
        'Resumindo: em "Backlog", "Overview", você vê o bloco inteiro; clique num passo para filtrar e no número para ver a linha do tempo de cada book ou Pre-order.',
        'Agora responda ao quiz deste módulo.',
    ]),
]

O = "m2-c1-overview"
perguntas = [
    cenario("q1", "Onde fica o Overview", (O, "p2"),
            'Você quer ver numa tela só como está o Backlog inteiro. Aonde vai?',
            ['"Minhas pendências"', '"Backlog", "Overview"', '"Pre-order", aba "Encerradas"', 'O sino'], 1,
            'O Overview do Backlog fica em "Backlog", "Overview".'),
    clique("q2", "Filtrar pelo passo", (O, "p6"),
           'Você quer ver só as Pre-orders. Clique onde filtra a tabela.',
           'Cada passo da linha do tempo filtra a tabela.'),
    cenario("q3", "Os quatro blocos", (O, "p4"),
            'Quais são os quatro blocos da "Linha do tempo geral", na ordem?',
            ['Book, Seleção, Pre-order e Pedido', 'Backlog, Pedido, Produção e Entrega', 'Pendências, Avisos, Mensagens e Treinamento', 'Rascunho, Fechado, Em andamento e Concluído'], 1,
            'O caminho tem quatro blocos: Backlog, Pedido, Produção e Entrega.'),
    cenario("q4", "Ver a linha do tempo de uma Pre-order", (O, "p8"),
            'Na tabela do Overview, como você vê a linha do tempo da solicitação nº 1?',
            ['Pelo sino', 'Clicando no número dela', 'Exportando a tabela', 'Não dá para ver'], 1,
            'O número abre a Pre-order (ou o book) na linha do tempo.'),
    cenario("q5", "O que o Overview conta", (O, "p3"),
            'O que o Overview mostra no alto da tela?',
            ['Só os books', 'Os books e solicitações no Backlog, os atrasados, a completude média e as pendências', 'Os preços de compra', 'As mensagens'], 1,
            'Os números do bloco: books e solicitações, atrasados, completude e pendências.'),
]

MODULO = {"modulo": {"id": 2, "titulo": "Overview do Backlog"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
