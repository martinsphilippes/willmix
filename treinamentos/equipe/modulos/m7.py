# Equipe · Módulo 7 · Seleção de itens
# `/app/booking/selection`: as abas, a busca e os filtros, agrupar os parecidos de vários
# fornecedores, comparar, escolher o vencedor, a caixa ("Alterar", "+ Embalagem"), as variações,
# o peso da caixa, a programação de compra, "O que a Wellmix precisa" e "Salvar", que abre a
# Pre-order com o Supplier do book. E recusar um item. Dados: `_demo/e2e/caminho-equipe.spec.ts`
# (ponto eq-m7-base: os books nº 1 e nº 2 fechados e travados com o login). Telas de 16/12/2026.
from roteiro_util import *  # noqa: F401,F403

C1 = "1 · Agrupar e comparar"
C2 = "2 · Escolher e programar"
C3 = "3 · Recusar um item"

BACKLOG = sel("aside button", "Backlog")
SELECAO = "aside a[href='/app/booking/selection']"
JR15 = '[data-selection-item]:has(:text-is("FG-JR15"))'
GERADOR = "[data-rounds-generator]"


cenas = [
    abertura("m7-a0-abertura", "Equipe Wellmix", "Seleção de itens", 7, [
        'Com os books fechados, começa a seleção: você compara os itens parecidos de vários fornecedores e escolhe o que vai ser pedido.',
        'Neste módulo, você aprende a agrupar, comparar, escolher o vencedor, ajustar a caixa e a programação, e mandar para a Pre-order.',
    ]),

    # ---------------------------------------------------------------- 1 · Agrupar e comparar
    capitulo("m7-c1-cartao", C1, 1, 3, "Agrupar e comparar", "As abas, a busca e o grupo para seleção",
             "Primeiro, você agrupa e compara."),
    tela("m7-c1-agrupar", C1, "eq-m7-base", inicio="/app/tasks", tarefa="Agrupar itens parecidos", passos=[
        clicar("p1", 'No menu, abra "Backlog".', BACKLOG, rotulo="Backlog", resumo='Abra o grupo "Backlog"', espera={"seletor": SELECAO}),
        clicar("p2", 'O número ao lado de "Seleção de itens" conta os itens que esperam por você: os dos books que você travou. Clique nele para abrir.', SELECAO,
               rotulo="Seleção de itens", rotulo_lado="direita", resumo='Clique em "Seleção de itens"',
               espera={"url": "/app/booking/selection", "rede": True}),
        mostrar("p3", 'As abas vão na ordem do trabalho: "Itens", para agrupar; "Blocos Sugeridos"; "Seleção", para escolher; "Com Solicitação Aberta"; e "Recusados".',
                "[data-selection-tab='items']", alvo_visual={"seletor": "[data-selection-tab='items']", "acima": 1}, foco=False),
        mostrar("p4", 'A aba "Itens" mostra só os itens ainda não trabalhados dos books fechados. Dá para filtrar pelo fornecedor, pela origem e pelo número do book.',
                "[data-selection-filter-book]", rotulo="Book nº", rotulo_lado="acima"),
        digitar("p5", 'A busca olha todos os campos. Digite "jar", para achar os potes',
                "main input[name=q]", "jar", enter=True, rotulo="Buscar", rotulo_lado="acima", resumo="Busque pelos itens parecidos",
                espera={"url": "q=jar", "rede": True}),
        mostrar("p6", 'Quatro potes, de dois fornecedores. Cada linha traz preço, MOQ, caixa, CBM e peso da caixa.',
                texto("4 itens"), alvo_visual={"texto": "4 itens", "acima": 2}, foco=False),
        marcar("p7", 'Marque todos os da tela, aqui em cima', "input[data-basket-all]", rotulo="Marcar todos", rotulo_lado="direita",
               resumo="Marque os itens"),
        clicar("p8", 'e clique em "Agrupar para seleção", na barra do pé da tela.', "[data-selection-group]", rotulo="Agrupar para seleção",
               rotulo_lado="acima", resumo='Clique em "Agrupar para seleção"', espera={"url": "tab=selection", "rede": True}),
        mostrar("p9", 'A aba "Seleção" abre com o grupo: quatro itens de dois fornecedores, lado a lado, para comparar.',
                texto("Grupo para seleção", exato=False), zoom=1.2),
        mostrar("p10", 'A coluna "Custo/peça" traz a previsão de preço do Sankhya, pedida ao fechar o book. Neste ambiente de treino o Sankhya não está ligado, por isso aparece "Sem previsão".',
                sel("main table tbody td", "Sem previsão"), zoom=1.2, pausa=0.6),
    ]),

    # ---------------------------------------------------------------- 2 · Escolher e programar
    capitulo("m7-c2-cartao", C2, 2, 3, "Escolher e programar", "O vencedor, a caixa, as variações e a programação",
             "Agora: escolher o vencedor e programar a compra."),
    tela("m7-c2-escolher", C2, "eq-m7-base", inicio="/app/booking/selection?q=jar", antes=[
        pre("marcar", "input[data-basket-all]"),
        pre("clicar", "[data-selection-group]", espera={"url": "tab=selection", "rede": True}),
    ], tarefa="Escolher e mandar para a Pre-order", passos=[
        clicar("p1", 'O pote com tampa da Shenzhen tem o menor preço. Clique em "Escolher" na linha dele.', f"{JR15} [data-selection-choose-button]",
               rotulo="Escolher", rotulo_lado="direita", resumo='Clique em "Escolher" no item que ganhou', espera={"texto": "outros itens recolhidos"}),
        mostrar("p2", 'O escolhido fica no alto, e os outros três são recolhidos. "Rever opções" traz todos de volta.',
                texto("outros itens recolhidos", exato=False), zoom=1.2),
        mostrar("p3", '"Alterar" muda a quantidade de peças da mesma caixa master, e o CBM acompanha. Já o botão "Mais Embalagem" cria uma embalagem com várias peças, e o preço é multiplicado pela quantidade. Se o produto vai num display, informe as "Peças no display": elas seguem até o cadastro do produto.',
                "[data-packing-alter]", rotulo="Alterar", rotulo_lado="acima",
                destaques=[{"alvo": {"seletor": "[data-packing-add]"}, "rotulo": "+ Embalagem", "em": {"em": "Embalagem"}},
                           {"alvo": {"seletor": "[data-packing-display-input]"}, "rotulo": "Peças no display", "em": {"em": "display"}}]),
        mostrar("p4", 'Em "Variações", uma linha por cor e uma coluna por embalagem. "Mais Variação" acrescenta uma cor, com o Pantone dela ao lado, e "Mix de cores" põe as cores sortidas na mesma embalagem. Cada combinação é pedida ao fornecedor.',
                "[data-packing-variation-add]", rotulo="+ Variação", rotulo_lado="direita",
                destaques=[{"alvo": {"seletor": "[data-packing-switch='mix']"}, "rotulo": "Mix de cores", "em": {"em": "Mix"}}]),
        digitar("p4b", 'Logo abaixo das Variações, o "Briefing da arte para a agência": o que a agência precisa saber para a arte final, como o estilo, os textos, os selos e o que evitar. Ele vai com a escolha, e a agência lê no pedido.',
                "[data-selection-art-brief-text]", "Arte no padrão da linha, logo Wellmix na frente e foto do pote em uso.",
                rotulo="Briefing da arte para a agência", rotulo_lado="acima", resumo="Escreva o briefing da arte"),
        mostrar("p5", 'Em "Programação de compra", o total de caixas e o número de programações. O portal divide igualmente, em caixas master inteiras.',
                f"{GERADOR} [data-generate-total]", rotulo="Total de caixas", rotulo_lado="acima",
                destaques=[{"alvo": {"seletor": f"{GERADOR} [data-generate-rounds]"}, "rotulo": "Programações", "em": {"em": "número"}}]),
        clicar("p6", 'Aqui, 200 caixas em duas programações, num container 40HC. Clique em "Gerar programação".', f"{GERADOR} [data-generate-submit]",
               rotulo="Gerar programação", rotulo_lado="direita", resumo='Clique em "Gerar programação"', espera={"seletor": '[data-request-schedule="on"]'}),
        mostrar("p7", 'O resultado mostra cada programação: caixas, peças, volume, o peso bruto e a ocupação do container. E o peso bruto por caixa. Se as Configurações têm um limite de peso, a caixa acima dele fica em vermelho, ou não deixa gravar.',
                texto("Peso bruto por caixa"), alvo_visual={"texto": "Resultado da programação", "acima": 1}, foco=False),
        clicar("p8", 'Agora as datas. Escolha o intervalo entre as programações: 30 dias.', '[data-request-schedule="on"] [data-schedule-interval="30"]',
               rotulo="30 dias", rotulo_lado="acima", resumo="Escolha o intervalo entre as programações"),
        data("p9", 'E a data da 1ª programação.', '[data-request-schedule="on"] input[type="date"]', 60, rotulo="Data da 1ª programação",
             rotulo_lado="acima", resumo="Escolha a data da 1ª programação"),
        digitar("p10", 'Em "O que a Wellmix precisa no produto", escreva o que o fornecedor deve atender: cor, embalagem, logo. Ele lê este texto.',
                "[data-selection-needs]", "Tampa preta e caixa colorida com a marca Wellmix.", rotulo="O que a Wellmix precisa no produto",
                rotulo_lado="acima", resumo="Escreva o que a Wellmix precisa"),
        mostrar("p11", 'Aqui, o portal avisa que ainda não há Pre-order aberta deste Supplier e desta família: o item abre uma Pre-order nova.',
                "[data-joint-consulta]", foco=False),
        clicar("p12", 'Clique em "Salvar". A Pre-order sai na hora para o Supplier do book.', "[data-selection-submit]", rotulo="Salvar", rotulo_lado="direita",
               resumo='Clique em "Salvar"', espera={"url": "created=1", "rede": True}),
        mostrar("p13", 'A Pre-order número 1 nasceu, com o pote e a programação. A partir daqui, a negociação é na Pre-order.',
                {"papel": "heading", "nome": "Pre-order nº 1"}, foco=False, pausa=0.6),
    ], cuidados=[
        {"erro": 'O portal não deixa começar outra seleção',
         "solucao": 'A seleção em andamento fica em rascunho no seu login. Grave com "Salvar" ou use "Cancelar esta seleção" antes de começar outra.'},
    ]),

    # ---------------------------------------------------------------- 3 · Recusar um item
    capitulo("m7-c3-cartao", C3, 3, 3, "Recusar um item", "O item que não interessa sai da fila",
             "Por último: recusar o que não interessa."),
    tela("m7-c3-recusar", C3, "eq-m7-base", inicio="/app/booking/selection", tarefa="Recusar um item", passos=[
        marcar("p1", 'A tigela não interessa. Marque a linha dela.', 'input[data-basket-item][aria-label="Agrupar Glass bowl 500ml"]',
               rotulo="Marcar", rotulo_lado="direita", resumo="Marque o item"),
        clicar("p2", 'Na barra do pé da tela, clique em "Recusar" e confirme.', "[data-selection-refuse]", rotulo="Recusar", rotulo_lado="acima",
               resumo='Clique em "Recusar" e confirme', espera={"rede": True, "ms": 800}),
        clicar("p3", 'O item sai da fila e conta como trabalhado. Ele fica na aba "Recusados".', "[data-selection-tab='refused']",
               rotulo="Recusados", rotulo_lado="abaixo", resumo='Abra a aba "Recusados"', espera={"url": "tab=refused", "rede": True}),
        mostrar("p4", 'Aqui ficam os itens recusados, com o motivo, quem recusou e quando. Se mudar de ideia, "Voltar para a seleção" devolve o item.', "main table", foco=False, pausa=0.6),
    ]),
    sua_vez("m7-c3-suavez", C3, "Seleção de itens", [
        'Em "Seleção de itens", busque os itens parecidos e marque-os',
        'Clique em "Agrupar para seleção" e compare',
        'Clique em "Escolher" no vencedor',
        'Escreva o briefing da arte para a agência',
        'Gere a programação de compra e escolha as datas',
        'Escreva o que a Wellmix precisa e clique em "Salvar"',
    ], "Sua vez. Pause o vídeo e faça uma seleção."),
    encerramento("m7-z9-resumo", "Seleção feita", "Agrupar, comparar, escolher, programar e salvar.", [
        'Resumindo: na aba "Itens" você junta os itens parecidos; na "Seleção", escolhe o vencedor, ajusta a caixa, as variações, o briefing da arte e a programação, e "Salvar" abre a Pre-order com o Supplier do book.',
        'O que não interessa, você recusa. Agora responda ao quiz deste módulo.',
    ]),
]

A = "m7-c1-agrupar"
E = "m7-c2-escolher"
perguntas = [
    cenario("q1", "O número do menu", (A, "p2"),
            'O que conta o número ao lado de "Seleção de itens", no menu?',
            ['Os books importados hoje', 'Os itens não trabalhados dos books que você travou', 'As Pre-orders abertas', 'As mensagens'], 1,
            'O número conta os itens à sua espera, dos books travados com você.'),
    clique("q2", "Agrupar", (A, "p8"),
           'Você marcou os potes. Clique onde eles viram um grupo para comparar.',
           '"Agrupar para seleção" abre a aba "Seleção" com o grupo.'),
    cenario("q3", "Escolher", (E, "p1"),
            'No grupo, quantos itens você escolhe como vencedor?',
            ['Todos', 'Um só', 'Dois, de fornecedores diferentes', 'Nenhum: o portal escolhe'], 1,
            'Marque o item que ganhou, um só. Os outros são recolhidos.'),
    cenario("q4", "\"Alterar\" a caixa", (E, "p3"),
            'O fornecedor põe 12 potes na caixa master, e a Wellmix quer 24 na mesma caixa. O que usar?',
            ['"+ Embalagem"', '"Alterar"', '"+ Variação"', '"Mix de cores"'], 1,
            '"Alterar" muda a quantidade de peças da mesma caixa master; o CBM acompanha.'),
    cenario("q5", "A programação", (E, "p6"),
            'Você digitou 200 caixas e duas programações. Como o portal divide?',
            ['Tudo na primeira', 'Igualmente, em caixas master inteiras: 100 em cada', 'Pelo preço', 'O fornecedor decide'], 1,
            'O total é dividido igualmente entre as programações, em caixas master inteiras.'),
    cenario("q6", "O que acontece no \"Salvar\"", (E, "p12"),
            'Num book subido pela Wellmix, o que acontece quando você clica em "Salvar" na Seleção?',
            ['Nada: fica só um rascunho', 'A Pre-order sai na hora para o Supplier do book', 'O pedido de compra é criado', 'O item é recusado'], 1,
            '"Salvar" abre a Pre-order com o Supplier do book (ou põe o item na Pre-order aberta dele).'),
    cenario("q7", "Recusar", ("m7-c3-recusar", "p3"),
            'Você recusou a tigela. Onde ela fica?',
            ['Some do portal', 'Na aba "Recusados", e conta como trabalhada', 'Volta para o book', 'Vai para a Pre-order'], 1,
            'O item recusado sai da fila, conta como trabalhado e fica na aba "Recusados".'),
    cenario("q8", "Briefing da arte", (E, "p4b"),
            'Onde a Wellmix escreve o que a agência precisa saber para a arte final do produto?',
            ['No passo Embalagem do pedido', 'Na Seleção, no "Briefing da arte para a agência", logo abaixo das Variações', 'Na conversa com o fornecedor', 'No Cadastrar produto'], 1,
            'O briefing da arte fica na Seleção, abaixo das Variações, e vai com a escolha. A agência lê no pedido.'),
]

MODULO = {"modulo": {"id": 7, "titulo": "Seleção de itens"}, "cenas": cenas, "quiz": {"corte": 0.8, "perguntas": perguntas}}
